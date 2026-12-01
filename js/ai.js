/* ==========================================================================
   AI Assistance, CEFR A1–C2 Generator, Structural Auto-Repair & Answer Engine
   (js/ai.js)
   - Never stores API keys in client-side code.
   - Connects to server endpoint /api/ai when configured on the backend.
   - Enforces the mandatory Topic -> Advantages/Disadvantages (>=3) ->
     [Claim, Why, Example, Result] hierarchy and auto-repairs missing sections
     before saving or displaying any topic mind map.
   ========================================================================== */

(function (global) {
  'use strict';

  const CEFR_LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

  function getDataModule() {
    if (global.MMData) return global.MMData;
    if (typeof require === 'function') {
      try { return require('./data.js'); } catch (_) { return null; }
    }
    return null;
  }

  /* ==========================================================================
     CEFR A1–C2 Linguistic Calibration Profiles
     ========================================================================== */
  const CEFR_PROFILES = {
    A1: {
      badge: 'A1 · Beginner',
      claimPrefix: '',
      whyPrefix: 'This is because ',
      examplePrefix: 'For example, ',
      resultPrefix: 'So ',
      viWhyPrefix: 'Điều này là vì ',
      viExamplePrefix: 'Ví dụ, ',
      viResultPrefix: 'Vì vậy, ',
      speakingOpen: (topic) => `Today I want to talk about ${topic}. It has both good points and bad points.`,
      speakingClose: 'In short, we should use the good sides carefully and reduce the problems.',
      writingIntro: (topic) => `Nowadays, ${topic} is very common in daily life. This essay looks at its main good points and some clear problems.`,
      writingConclusion: (topic) => `In conclusion, ${topic} helps people in many ways, although some problems still happen. Using it wisely brings better results for everyone.`
    },
    A2: {
      badge: 'A2 · Elementary',
      claimPrefix: '',
      whyPrefix: 'The main reason is that ',
      examplePrefix: 'For instance, ',
      resultPrefix: 'As a result, ',
      viWhyPrefix: 'Lý do chính là ',
      viExamplePrefix: 'Chẳng hạn, ',
      viResultPrefix: 'Kết quả là ',
      speakingOpen: (topic) => `I would like to share my thoughts on ${topic}, which affects our everyday life in several ways.`,
      speakingClose: 'Overall, balancing the advantages and drawbacks helps us make smarter everyday choices.',
      writingIntro: (topic) => `In modern daily life, ${topic} plays an important role. While it offers clear benefits for many people, it also creates several practical difficulties.`,
      writingConclusion: (topic) => `To sum up, ${topic} brings useful benefits along with real challenges. Careful planning helps people enjoy the positives while limiting the negatives.`
    },
    B1: {
      badge: 'B1 · Intermediate',
      claimPrefix: '',
      whyPrefix: 'This occurs because ',
      examplePrefix: 'A practical example is that ',
      resultPrefix: 'Therefore, ',
      viWhyPrefix: 'Điều này xảy ra bởi vì ',
      viExamplePrefix: 'Một ví dụ thực tế là ',
      viResultPrefix: 'Do đó, ',
      speakingOpen: (topic) => `When considering ${topic}, it is clear that this issue brings noticeable benefits as well as real challenges for society.`,
      speakingClose: 'All things considered, maximizing these benefits while managing the drawbacks is essential.',
      writingIntro: (topic) => `In recent years, ${topic} has attracted growing public attention. Although it offers meaningful advantages for individuals and communities, certain drawbacks must also be addressed.`,
      writingConclusion: (topic) => `In conclusion, ${topic} delivers strong practical value despite its associated problems. Thoughtful policies and personal awareness can ensure positive long-term outcomes.`
    },
    B2: {
      badge: 'B2 · Upper-Intermediate',
      claimPrefix: '',
      whyPrefix: 'This is largely because ',
      examplePrefix: 'A concrete illustration is that ',
      resultPrefix: 'Consequently, ',
      viWhyPrefix: 'Nguyên nhân chủ yếu là do ',
      viExamplePrefix: 'Một minh chứng cụ thể là ',
      viResultPrefix: 'Hệ quả là ',
      speakingOpen: (topic) => `In my view, ${topic} represents a multi-faceted topic with compelling advantages alongside genuine concerns that deserve careful evaluation.`,
      speakingClose: 'On balance, I would argue that targeted measures can mitigate the drawbacks so that communities capture the full benefits.',
      writingIntro: (topic) => `In contemporary society, ${topic} has become a central topic of debate. While proponents highlight its measurable benefits, critics rightly point out significant challenges that require balanced solutions.`,
      writingConclusion: (topic) => `In conclusion, although ${topic} entails clear risks if left unmanaged, its substantial advantages cannot be overlooked. Implementing practical safeguards allows society to harness these gains responsibly.`
    },
    C1: {
      badge: 'C1 · Advanced',
      claimPrefix: '',
      whyPrefix: 'This stems from the fact that ',
      examplePrefix: 'To illustrate this mechanism, ',
      resultPrefix: 'As a direct consequence, ',
      viWhyPrefix: 'Điều này bắt nguồn từ thực tế rằng ',
      viExamplePrefix: 'Để minh họa cơ chế này, ',
      viResultPrefix: 'Hệ quả trực tiếp là ',
      speakingOpen: (topic) => `Examining ${topic} critically reveals a nuanced trade-off between substantial structural gains and unintended socioeconomic consequences.`,
      speakingClose: 'Ultimately, sustained governance and informed civic habits determine whether the advantages outweigh the systemic costs.',
      writingIntro: (topic) => `Across rapidly evolving societies, ${topic} exemplifies a complex balance between innovation-driven progress and emerging structural vulnerabilities. This essay evaluates both dimensions with concrete evidence.`,
      writingConclusion: (topic) => `Ultimately, while ${topic} introduces tangible vulnerabilities that demand proactive regulation, its transformative benefits remain compelling when supported by equitable policy frameworks.`
    },
    C2: {
      badge: 'C2 · Mastery',
      claimPrefix: '',
      whyPrefix: 'The underlying mechanism is that ',
      examplePrefix: 'A compelling real-world illustration is that ',
      resultPrefix: 'Inevitably, this culminates in the outcome that ',
      viWhyPrefix: 'Cơ chế cốt lõi đằng sau là ',
      viExamplePrefix: 'Một minh chứng thực tiễn thuyết phục là ',
      viResultPrefix: 'Tất yếu, điều này dẫn tới hệ quả rằng ',
      speakingOpen: (topic) => `Any rigorous appraisal of ${topic} must weigh its far-reaching catalytic benefits against the subtler externalities it generates across institutions.`,
      speakingClose: 'Paradoxically, only disciplined oversight ensures that long-term societal gains are not undermined by unchecked short-term convenience.',
      writingIntro: (topic) => `Few contemporary issues illustrate the tension between modernization and resilience as vividly as ${topic}. A balanced analysis reveals both transformative dividends and structural risks requiring calibrated intervention.`,
      writingConclusion: (topic) => `In light of this analysis, ${topic} should neither be embraced uncritically nor dismissed outright; rather, targeted institutional safeguards are indispensable to secure enduring public value.`
    }
  };

  /* ==========================================================================
     Curated Domain Blueprints (Each with 3+ Advantages & 3+ Disadvantages)
     ========================================================================== */
  const TOPIC_BLUEPRINTS = {
    education: {
      name: 'Education & Lifelong Learning',
      viName: 'Giáo dục & Học tập suốt đời',
      icon: '🎓',
      ipa: '/ˌedʒuˈkeɪʃn/',
      collocations: ['critical thinking', 'bridge the educational gap'],
      advantages: [
        {
          title: 'online courses bridge the educational gap',
          vi: 'khóa học trực tuyến thu hẹp khoảng cách giáo dục',
          ipa: '/brɪdʒ ðə ɡæp/',
          collocations: ['bridge the educational gap', 'online courses'],
          claim: {
            title: 'Online courses bridge the educational gap between urban and rural learners.',
            vi: 'Các khóa học trực tuyến giúp thu hẹp khoảng cách giáo dục giữa người học thành thị và nông thôn.',
            ipa: '/brɪdʒ ðə ɡæp/',
            collocations: ['bridge the educational gap', 'rural learners']
          },
          why: {
            title: 'Digital classrooms deliver qualified teachers and interactive exercises anywhere with internet access.',
            vi: 'Lớp học số mang giáo viên giỏi và bài tập tương tác tới mọi nơi có kết nối internet.',
            ipa: '/ˈdɪdʒɪtl ˈklɑːsruːmz/',
            collocations: ['digital classrooms', 'qualified teachers']
          },
          example: {
            title: 'High school students in remote mountain districts attend live university prep lessons streamed from major cities.',
            vi: 'Học sinh trung học ở các huyện miền núi xa xôi tham gia tiết ôn thi đại học phát trực tiếp từ các thành phố lớn.',
            ipa: '/rɪˈməʊt ˈdɪstrɪkts/',
            collocations: ['remote districts', 'university prep']
          },
          result: {
            title: 'Rural youths gain fairer admission prospects and stronger career mobility.',
            vi: 'Thanh niên nông thôn có cơ hội trúng tuyển công bằng hơn và khả năng thăng tiến nghề nghiệp vững chắc hơn.',
            ipa: '/kəˈrɪə məʊˈbɪləti/',
            collocations: ['admission prospects', 'career mobility']
          }
        },
        {
          title: 'modern curricula foster critical thinking',
          vi: 'chương trình hiện đại nuôi dưỡng tư duy phản biện',
          ipa: '/ˈkrɪtɪkl ˈθɪŋkɪŋ/',
          collocations: ['critical thinking', 'modern curricula'],
          claim: {
            title: 'Modern curricula centered on projects foster critical thinking and analytical reasoning.',
            vi: 'Chương trình học hiện đại lấy dự án làm trung tâm nuôi dưỡng tư duy phản biện và lập luận phân tích.',
            ipa: '/ˌænəˈlɪtɪkl ˈriːznɪŋ/',
            collocations: ['modern curricula', 'critical thinking']
          },
          why: {
            title: 'Solving real case studies requires evaluating evidence rather than memorizing textbook paragraphs by heart.',
            vi: 'Giải quyết tình huống thực tế đòi hỏi đánh giá bằng chứng thay vì học thuộc lòng đoạn văn sách giáo khoa.',
            ipa: '/ˈevɪdəns/',
            collocations: ['case studies', 'evaluate evidence']
          },
          example: {
            title: 'Secondary teams designing a school water-saving plan test meter data and present cost calculations to teachers.',
            vi: 'Các nhóm học sinh thiết kế kế hoạch tiết kiệm nước tại trường phải kiểm tra số liệu đồng hồ và trình bày bài toán chi phí trước giáo viên.',
            ipa: '/kɒst ˌkælkjuˈleɪʃnz/',
            collocations: ['water-saving plan', 'cost calculations']
          },
          result: {
            title: 'Graduates enter dynamic workplaces equipped to make sound independent decisions.',
            vi: 'Sinh viên tốt nghiệp bước vào môi trường làm việc năng động với năng lực tự đưa ra quyết định sáng suốt.',
            ipa: '/ˌɪndɪˈpendənt dɪˈsɪʒnz/',
            collocations: ['dynamic workplaces', 'independent decisions']
          }
        },
        {
          title: 'extracurricular activities develop soft skills',
          vi: 'hoạt động ngoại khóa phát triển kỹ năng mềm',
          ipa: '/ˌekstrəkəˈrɪkjələ/',
          collocations: ['extracurricular activities', 'soft skills'],
          claim: {
            title: 'Extracurricular activities help students cultivate teamwork, empathy, and practical leadership.',
            vi: 'Hoạt động ngoại khóa giúp học sinh rèn luyện tinh thần đồng đội, sự đồng cảm và kỹ năng lãnh đạo thực tế.',
            ipa: '/ˈsɒft skɪlz/',
            collocations: ['extracurricular activities', 'practical leadership']
          },
          why: {
            title: 'Running clubs and community events demands communication, conflict resolution, and deadline management.',
            vi: 'Điều hành câu lạc bộ và sự kiện cộng đồng đòi hỏi giao tiếp, giải quyết xung đột và quản lý hạn chót.',
            ipa: '/ˈdedlaɪn ˈmænɪdʒmənt/',
            collocations: ['conflict resolution', 'deadline management']
          },
          example: {
            title: 'University debate club members coordinate weekly workshops and mentor shy first-year students.',
            vi: 'Thành viên câu lạc bộ tranh biện đại học điều phối hội thảo hằng tuần và hướng dẫn sinh viên năm nhất còn rụt rè.',
            ipa: '/dɪˈbeɪt klʌb/',
            collocations: ['debate club', 'weekly workshops']
          },
          result: {
            title: 'Learners build lasting confidence that improves both academic presentations and job interviews.',
            vi: 'Người học xây dựng sự tự tin bền vững giúp cải thiện cả thuyết trình học thuật lẫn phỏng vấn xin việc.',
            ipa: '/ˈkɒnfɪdəns/',
            collocations: ['academic presentations', 'job interviews']
          }
        }
      ],
      disadvantages: [
        {
          title: 'rising tuition fees cause student debt',
          vi: 'học phí tăng cao gây nợ nần cho sinh viên',
          ipa: '/tjuˈɪʃn fiːz/',
          collocations: ['tuition fees', 'financial burden'],
          claim: {
            title: 'Rising university tuition fees place a heavy financial burden on working-class families.',
            vi: 'Học phí đại học tăng cao đặt gánh nặng tài chính nặng nề lên các gia đình lao động.',
            ipa: '/faɪˈnænʃl ˈbɜːdn/',
            collocations: ['tuition fees', 'financial burden']
          },
          why: {
            title: 'Higher degree costs force students without full scholarships to borrow loans or work exhausting shifts.',
            vi: 'Chi phí bằng cấp cao buộc sinh viên không có học bổng toàn phần phải vay nợ hoặc làm thêm những ca kiệt sức.',
            ipa: '/ˈskɒləʃɪps/',
            collocations: ['full scholarships', 'exhausting shifts']
          },
          example: {
            title: 'An undergraduate working twenty-five hours weekly in a convenience store struggles to finish lab reports on time.',
            vi: 'Một sinh viên làm thêm hai mươi lăm giờ mỗi tuần tại cửa hàng tiện lợi chật vật hoàn thành báo cáo thí nghiệm đúng hạn.',
            ipa: '/ˌʌndəˈɡrædʒuət/',
            collocations: ['convenience store', 'lab reports']
          },
          result: {
            title: 'Talented low-income youths risk dropping out or delaying marriage and savings after graduation.',
            vi: 'Thanh niên giỏi có thu nhập thấp đối mặt nguy cơ bỏ học hoặc trì hoãn lập gia đình và tiết kiệm sau tốt nghiệp.',
            ipa: '/ˈdrɒpɪŋ aʊt/',
            collocations: ['low-income youths', 'after graduation']
          }
        },
        {
          title: 'digital divide widens unequal access',
          vi: 'khoảng cách số khoét sâu bất bình đẳng tiếp cận',
          ipa: '/ˈdɪdʒɪtl dɪˈvaɪd/',
          collocations: ['digital divide', 'unequal access'],
          claim: {
            title: 'The digital divide prevents under-resourced learners from participating equally in modern classes.',
            vi: 'Khoảng cách số ngăn cản người học thiếu thốn thiết bị tham gia bình đẳng vào các lớp học hiện đại.',
            ipa: '/ˌʌndə rɪˈzɔːst/',
            collocations: ['digital divide', 'modern classes']
          },
          why: {
            title: 'Many low-income households lack stable Wi-Fi, quiet study spaces, or individual laptops.',
            vi: 'Nhiều hộ gia đình thu nhập thấp thiếu mạng Wi-Fi ổn định, không gian học yên tĩnh hoặc máy tính cá nhân.',
            ipa: '/ˈlæptɒps/',
            collocations: ['stable Wi-Fi', 'individual laptops']
          },
          example: {
            title: 'Children in rural villages sharing one basic phone for homework often miss timed online quizzes.',
            vi: 'Trẻ em ở vùng nông thôn dùng chung một chiếc điện thoại cơ bản để làm bài tập thường xuyên bị lỡ các bài kiểm tra trực tuyến tính giờ.',
            ipa: '/ˈɒnlaɪn ˈkwɪzɪz/',
            collocations: ['rural villages', 'online quizzes']
          },
          result: {
            title: 'Educational inequality deepens across regions instead of narrowing through technology.',
            vi: 'Bất bình đẳng giáo dục ngày càng sâu sắc giữa các vùng miền thay vì thu hẹp nhờ công nghệ.',
            ipa: '/ˌɪnɪˈkwɒləti/',
            collocations: ['educational inequality', 'across regions']
          }
        },
        {
          title: 'exam-heavy curricula trigger learner burnout',
          vi: 'chương trình nặng thi cử gây kiệt sức cho người học',
          ipa: '/ˈlɜːnə ˈbɜːnaʊt/',
          collocations: ['exam pressure', 'learner burnout'],
          claim: {
            title: 'Exam-obsessed schooling stifles creativity and causes chronic burnout among teenagers.',
            vi: 'Nền giáo dục quá ám ảnh bởi thi cử kìm hãm sự sáng tạo và gây kiệt sức kéo dài cho thanh thiếu niên.',
            ipa: '/ˈkrɒnɪk ˈbɜːnaʊt/',
            collocations: ['exam-obsessed schooling', 'chronic burnout']
          },
          why: {
            title: 'Measuring success purely through standardized grades leaves little room for curiosity, art, or rest.',
            vi: 'Đo lường thành công chỉ bằng điểm thi chuẩn hóa khiến học sinh không còn khoảng trống cho sự tò mò, nghệ thuật hay nghỉ ngơi.',
            ipa: '/ˈstændədaɪzd ɡreɪdz/',
            collocations: ['standardized grades', 'little room']
          },
          example: {
            title: 'Twelfth-grade learners attending evening cram classes until 10 p.m. rarely sleep seven hours before school.',
            vi: 'Học sinh lớp 12 học thêm buổi tối đến 10 giờ đêm hiếm khi ngủ đủ bảy tiếng trước giờ đến lớp.',
            ipa: '/kræm ˈklɑːsɪz/',
            collocations: ['cram classes', 'seven hours']
          },
          result: {
            title: 'Teenagers experience rising anxiety levels and lose intrinsic motivation for lifelong learning.',
            vi: 'Thanh thiếu niên gia tăng mức độ lo âu và đánh mất động lực nội tại cho việc học tập suốt đời.',
            ipa: '/ɪnˈtrɪnsɪk ˌməʊtɪˈveɪʃn/',
            collocations: ['anxiety levels', 'intrinsic motivation']
          }
        }
      ]
    },

    tourism: {
      name: 'Sustainable Tourism & Culture',
      viName: 'Du lịch bền vững & Văn hóa',
      icon: '✈️',
      ipa: '/ˈtʊərɪzəm/',
      collocations: ['sustainable tourism', 'cultural heritage'],
      advantages: [
        {
          title: 'ecotourism boosts local jobs and incomes',
          vi: 'du lịch sinh thái tạo việc làm và thu nhập địa phương',
          ipa: '/ˈiːkəʊtʊərɪzəm/',
          collocations: ['ecotourism', 'boost the local economy'],
          claim: {
            title: 'Ecotourism boosts the local economy and creates stable livelihoods for host communities.',
            vi: 'Du lịch sinh thái thúc đẩy kinh tế địa phương và tạo sinh kế ổn định cho cộng đồng bản địa.',
            ipa: '/ˈlaɪvlihʊdz/',
            collocations: ['ecotourism', 'boost the local economy']
          },
          why: {
            title: 'Travelers pay directly for family-run homestays, local cuisine, guiding services, and handmade souvenirs.',
            vi: 'Du khách trả tiền trực tiếp cho homestay gia đình, ẩm thực địa phương, dịch vụ dẫn đường và quà lưu niệm thủ công.',
            ipa: '/ˈhəʊmsteɪz/',
            collocations: ['local cuisine', 'handmade souvenirs']
          },
          example: {
            title: 'Villagers in Ninh Binh operating rowboat tours earn dependable incomes while protecting limestone river landscapes.',
            vi: 'Người dân ở Ninh Bình chèo đò du lịch có thu nhập ổn định đồng thời bảo vệ cảnh quan sông núi đá vôi.',
            ipa: '/ˈlaɪmstəʊn/',
            collocations: ['rowboat tours', 'river landscapes']
          },
          result: {
            title: 'Fewer young residents need to leave their hometowns for low-paid factory work in megacities.',
            vi: 'Ít người trẻ phải rời bỏ quê hương để làm công nhân lương thấp ở các siêu đô thị hơn.',
            ipa: '/ˈmeɡəsɪtiz/',
            collocations: ['leave hometowns', 'factory work']
          }
        },
        {
          title: 'heritage tourism funds cultural preservation',
          vi: 'du lịch di sản cấp vốn bảo tồn văn hóa',
          ipa: '/ˈherɪtɪdʒ/',
          collocations: ['cultural heritage', 'preserve heritage sites'],
          claim: {
            title: 'Visitor ticket sales fund the restoration of cultural heritage and historical sites.',
            vi: 'Doanh thu vé tham quan tài trợ cho việc trùng tu di sản văn hóa và các di tích lịch sử.',
            ipa: '/ˌrestəˈreɪʃn/',
            collocations: ['cultural heritage', 'historical sites']
          },
          why: {
            title: 'Conservation projects require continuous budgets for skilled artisans and structural maintenance.',
            vi: 'Các dự án bảo tồn đòi hỏi ngân sách liên tục cho nghệ nhân lành nghề và bảo trì công trình.',
            ipa: '/ˌkɒnsəˈveɪʃn/',
            collocations: ['conservation projects', 'skilled artisans']
          },
          example: {
            title: 'Hue Citadel entrance fees finance traditional woodcarving repairs on royal pavilions damaged by storms.',
            vi: 'Tiền vé tham quan Đại Nội Huế tài trợ việc phục chế chạm khắc gỗ truyền thống trên các cung điện bị bão làm hư hại.',
            ipa: '/ˈsɪtədel/',
            collocations: ['entrance fees', 'traditional woodcarving']
          },
          result: {
            title: 'Architectural treasures survive intact for future citizens and international researchers.',
            vi: 'Những báu vật kiến trúc được gìn giữ nguyên vẹn cho công dân tương lai và các nhà nghiên cứu quốc tế.',
            ipa: '/ˌɑːkɪˈtektʃərəl/',
            collocations: ['architectural treasures', 'future citizens']
          }
        },
        {
          title: 'travel broadens cross-cultural understanding',
          vi: 'du lịch mở rộng sự thấu hiểu đa văn hóa',
          ipa: '/ˈkʌltʃərəl ˌʌndəˈstændɪŋ/',
          collocations: ['cross-cultural understanding', 'breathtaking scenery'],
          claim: {
            title: 'Meaningful travel experiences nurture cross-cultural empathy and appreciation for diversity.',
            vi: 'Trải nghiệm du lịch có chiều sâu nuôi dưỡng sự đồng cảm đa văn hóa và trân trọng sự đa dạng.',
            ipa: '/ˈempəθi/',
            collocations: ['cross-cultural empathy', 'meaningful travel']
          },
          why: {
            title: 'Engaging respectfully with local customs challenges stereotypes formed through distant headlines.',
            vi: 'Tiếp xúc tôn trọng với phong tục bản địa giúp xóa bỏ định kiến hình thành qua tin tức từ xa.',
            ipa: '/ˈsteriətaɪps/',
            collocations: ['local customs', 'challenges stereotypes']
          },
          example: {
            title: 'Overseas guests joining a Mekong Delta cooking class learn sustainable rice-farming traditions firsthand.',
            vi: 'Du khách nước ngoài tham gia lớp học nấu ăn ở Đồng bằng sông Cửu Long trực tiếp tìm hiểu truyền thống trồng lúa bền vững.',
            ipa: '/ˈfɜːsthænd/',
            collocations: ['cooking class', 'farming traditions']
          },
          result: {
            title: 'Visitors return home as thoughtful cultural ambassadors promoting peaceful global dialogue.',
            vi: 'Du khách trở về nước như những đại sứ văn hóa sâu sắc thúc đẩy đối thoại hòa bình toàn cầu.',
            ipa: '/æmˈbæsədəz/',
            collocations: ['cultural ambassadors', 'global dialogue']
          }
        }
      ],
      disadvantages: [
        {
          title: 'over-commercialisation erodes authenticity',
          vi: 'thương mại hóa quá mức làm xói mòn tính nguyên bản',
          ipa: '/ˌəʊvəkəˌmɜːʃəlaɪˈzeɪʃn/',
          collocations: ['over-commercialisation', 'authenticity'],
          claim: {
            title: 'Uncontrolled mass tourism fuels over-commercialisation and erodes cultural authenticity.',
            vi: 'Du lịch đại chúng không kiểm soát thúc đẩy thương mại hóa quá mức và làm xói mòn tính nguyên bản văn hóa.',
            ipa: '/ɔːθenˈtɪsəti/',
            collocations: ['over-commercialisation', 'cultural authenticity']
          },
          why: {
            title: 'Local vendors replace genuine heritage crafts with cheap imported trinkets to chase high visitor turnover.',
            vi: 'Người bán địa phương thay thế hàng thủ công di sản đích thực bằng đồ lưu niệm nhập khẩu rẻ tiền để chạy theo lượng khách đông.',
            ipa: '/ˈtrɪŋkɪts/',
            collocations: ['heritage crafts', 'visitor turnover']
          },
          example: {
            title: 'Traditional village festivals turned into daily photo-op performances lose their spiritual meaning for elders.',
            vi: 'Lễ hội làng truyền thống bị biến thành màn trình diễn chụp ảnh hằng ngày đánh mất ý nghĩa tâm linh với người lớn tuổi.',
            ipa: '/ˈspɪrɪtʃuəl/',
            collocations: ['village festivals', 'spiritual meaning']
          },
          result: {
            title: 'Communities become alienated from their own heritage while discerning tourists look elsewhere.',
            vi: 'Cộng đồng dần xa lạ với chính di sản của mình trong khi du khách tinh tế tìm đến những điểm đến khác.',
            ipa: '/ˈeɪliəneɪtɪd/',
            collocations: ['discerning tourists', 'own heritage']
          }
        },
        {
          title: 'seasonal overcrowding strains ecosystems',
          vi: 'quá tải theo mùa gây áp lực lên hệ sinh thái',
          ipa: '/ˌəʊvəˈkraʊdɪŋ/',
          collocations: ['overcrowding', 'fragile ecosystems'],
          claim: {
            title: 'Peak-season tourist overcrowding pollutes fragile beaches, trails, and wildlife habitats.',
            vi: 'Tình trạng quá tải khách mùa cao điểm gây ô nhiễm các bãi biển, đường mòn và môi trường sống hoang dã mong manh.',
            ipa: '/ˈfrædʒaɪl/',
            collocations: ['tourist overcrowding', 'wildlife habitats']
          },
          why: {
            title: 'Sudden spikes in hotel sewage, boat fuel, and single-use plastics overwhelm small municipal waste systems.',
            vi: 'Lượng nước thải khách sạn, nhiên liệu tàu thuyền và nhựa dùng một lần tăng đột biến làm quá tải hệ thống xử lý rác địa phương.',
            ipa: '/ˈsjuːɪdʒ/',
            collocations: ['single-use plastics', 'waste systems']
          },
          example: {
            title: 'Overcrowded island beaches during national holidays often accumulate tons of discarded beverage bottles within days.',
            vi: 'Các bãi biển đảo quá tải vào dịp lễ quốc gia thường tích tụ hàng tấn chai nước bị vứt bỏ chỉ trong vài ngày.',
            ipa: '/ˈbevrɪdʒ ˈbɒtlz/',
            collocations: ['island beaches', 'beverage bottles']
          },
          result: {
            title: 'Marine biodiversity declines rapidly and costly coastal cleanups fall onto local taxpayers.',
            vi: 'Đa dạng sinh học biển suy giảm nhanh chóng và chi phí dọn dẹp bờ biển đè nặng lên người đóng thuế địa phương.',
            ipa: '/ˈkəʊstl ˈkliːnʌps/',
            collocations: ['marine biodiversity', 'local taxpayers']
          }
        },
        {
          title: 'tourism inflation prices out local residents',
          vi: 'lạm phát du lịch đẩy người dân địa phương ra ngoài',
          ipa: '/ɪnˈfleɪʃn/',
          collocations: ['living costs', 'local residents'],
          claim: {
            title: 'Rapid tourism growth drives up property rents and everyday living costs for locals.',
            vi: 'Tăng trưởng du lịch nóng đẩy giá thuê nhà và chi phí sinh hoạt hằng ngày tăng cao cho người dân bản địa.',
            ipa: '/ˈprɒpəti rents/',
            collocations: ['property rents', 'living costs']
          },
          why: {
            title: 'Investors convert neighborhood homes into short-term tourist villas and boutique cafes priced for visitors.',
            vi: 'Nhà đầu tư biến nhà ở khu dân cư thành biệt thự du lịch ngắn ngày và quán cà phê định giá cho khách du lịch.',
            ipa: '/ˈʃɔːt tɜːm ˈvɪləz/',
            collocations: ['short-term villas', 'neighborhood homes']
          },
          example: {
            title: 'Young families working regular retail jobs in coastal resort towns struggle to afford downtown apartments.',
            vi: 'Các gia đình trẻ làm công việc bán lẻ bình thường ở thị trấn nghỉ dưỡng ven biển chật vật thuê căn hộ gần trung tâm.',
            ipa: '/rɪˈzɔːt taʊnz/',
            collocations: ['resort towns', 'downtown apartments']
          },
          result: {
            title: 'Longtime residents relocate far from workplaces, weakening neighborhood cohesion.',
            vi: 'Cư dân lâu năm phải chuyển ra xa nơi làm việc, làm suy yếu sự gắn kết cộng đồng khu phố.',
            ipa: '/kəʊˈhiːʒn/',
            collocations: ['longtime residents', 'neighborhood cohesion']
          }
        }
      ]
    },

    technology: {
      name: 'Artificial Intelligence & Digital Life',
      viName: 'Trí tuệ nhân tạo & Đời sống số',
      icon: '🤖',
      ipa: '/ˌɑːtɪˈfɪʃl ɪnˈtelɪdʒəns/',
      collocations: ['automate repetitive tasks', 'data privacy'],
      advantages: [
        {
          title: 'automate repetitive tasks to raise productivity',
          vi: 'tự động hóa việc lặp lại để nâng cao năng suất',
          ipa: '/ˈɔːtəmeɪt/',
          collocations: ['automate repetitive tasks', 'boost productivity'],
          claim: {
            title: 'AI tools automate repetitive tasks so professionals can focus on high-value creative work.',
            vi: 'Công cụ AI tự động hóa các tác vụ lặp lại để người đi làm tập trung vào công việc sáng tạo giá trị cao.',
            ipa: '/rɪˈpetətɪv tɑːsks/',
            collocations: ['automate repetitive tasks', 'creative work']
          },
          why: {
            title: 'Machine learning processes invoices, schedules, and translations in seconds without fatigue.',
            vi: 'Học máy xử lý hóa đơn, lịch trình và bản dịch chỉ trong vài giây mà không biết mệt mỏi.',
            ipa: '/məˈʃiːn ˈlɜːnɪŋ/',
            collocations: ['machine learning', 'process invoices']
          },
          example: {
            title: 'Customer support teams using AI ticket-sorting assistants resolve urgent billing issues twice as fast.',
            vi: 'Đội ngũ chăm sóc khách hàng sử dụng trợ lý AI phân loại yêu cầu giải quyết các lỗi thanh toán khẩn cấp nhanh gấp đôi.',
            ipa: '/ˈkʌstəmə səˈpɔːt/',
            collocations: ['customer support', 'urgent issues']
          },
          result: {
            title: 'Companies cut operating delays and employees experience fewer tedious administrative hours.',
            vi: 'Doanh nghiệp giảm chậm trễ vận hành và nhân viên giảm bớt nhiều giờ làm giấy tờ nhàm chán.',
            ipa: '/ədˈmɪnɪstrətɪv/',
            collocations: ['operating delays', 'administrative hours']
          }
        },
        {
          title: 'personalized digital tutoring accelerates learning',
          vi: 'gia sư số cá nhân hóa đẩy nhanh tốc độ học tập',
          ipa: '/ˈpɜːsənəlaɪzd/',
          collocations: ['personalized learning', 'instant feedback'],
          claim: {
            title: 'Adaptive digital platforms deliver personalized feedback tailored to each learner’s pace.',
            vi: 'Nền tảng số thích ứng cung cấp phản hồi cá nhân hóa phù hợp với tốc độ của từng người học.',
            ipa: '/əˈdæptɪv/',
            collocations: ['personalized feedback', 'learner pace']
          },
          why: {
            title: 'Intelligent software detects recurring grammar mistakes and recommends targeted practice exercises.',
            vi: 'Phần mềm thông minh phát hiện lỗi ngữ pháp lặp lại và đề xuất bài tập luyện đúng trọng tâm.',
            ipa: '/rɪˈkɜːrɪŋ/',
            collocations: ['grammar mistakes', 'targeted exercises']
          },
          example: {
            title: 'Language apps using spaced repetition schedule difficult English collocations right before the learner forgets them.',
            vi: 'Ứng dụng học ngoại ngữ áp dụng lặp lại ngắt quãng lên lịch ôn cụm từ tiếng Anh khó ngay trước khi người học quên.',
            ipa: '/speɪst ˌrepəˈtɪʃn/',
            collocations: ['spaced repetition', 'English collocations']
          },
          result: {
            title: 'Self-learners retain vocabulary longer and build confidence outside traditional classrooms.',
            vi: 'Người tự học ghi nhớ từ vựng lâu hơn và tự tin hơn ngoài phạm vi lớp học truyền thống.',
            ipa: '/rɪˈteɪn/',
            collocations: ['retain vocabulary', 'self-learners']
          }
        },
        {
          title: 'cashless payments and smart healthcare access',
          vi: 'thanh toán không tiền mặt và tiếp cận y tế thông minh',
          ipa: '/ˈkæʃləs ˈpeɪmənt/',
          collocations: ['cashless payment', 'digital services'],
          claim: {
            title: 'Digital ecosystems simplify daily life through instant cashless payments and telehealth services.',
            vi: 'Hệ sinh thái số đơn giản hóa đời sống hằng ngày thông qua thanh toán không tiền mặt tức thì và khám bệnh từ xa.',
            ipa: '/ˈtelɪhelθ/',
            collocations: ['cashless payments', 'telehealth services']
          },
          why: {
            title: 'Mobile wallets and video consultations remove long physical queues at banks and clinics.',
            vi: 'Ví điện tử và tư vấn qua video xóa bỏ cảnh xếp hàng chờ đợi lâu tại ngân hàng và phòng khám.',
            ipa: '/ˈməʊbaɪl ˈwɒlɪts/',
            collocations: ['mobile wallets', 'video consultations']
          },
          example: {
            title: 'Elderly patients in rural communes consult city cardiologists via hospital apps without six-hour bus rides.',
            vi: 'Bệnh nhân cao tuổi ở xã nông thôn tư vấn bác sĩ tim mạch thành phố qua ứng dụng bệnh viện mà không phải đi xe buýt sáu tiếng.',
            ipa: '/ˌkɑːdiˈɒlədʒɪsts/',
            collocations: ['elderly patients', 'hospital apps']
          },
          result: {
            title: 'Essential public services become faster, safer, and far more accessible nationwide.',
            vi: 'Các dịch vụ công thiết yếu trở nên nhanh hơn, an toàn hơn và dễ tiếp cận hơn trên toàn quốc.',
            ipa: '/əkˈsesəbl/',
            collocations: ['public services', 'accessible nationwide']
          }
        }
      ],
      disadvantages: [
        {
          title: 'data privacy risks and online scams',
          vi: 'rủi ro bảo mật dữ liệu và lừa đảo trực tuyến',
          ipa: '/ˈdeɪtə ˈprɪvəsi/',
          collocations: ['data privacy', 'online scams'],
          claim: {
            title: 'Expanding digital platforms heighten data privacy vulnerabilities and sophisticated cyber scams.',
            vi: 'Việc mở rộng nền tảng số làm tăng lỗ hổng bảo mật dữ liệu và các vụ lừa đảo mạng tinh vi.',
            ipa: '/ˌvʌlnərəˈbɪlətiz/',
            collocations: ['data privacy', 'cyber scams']
          },
          why: {
            title: 'Apps collect vast biometric and banking records that criminals exploit when security controls fail.',
            vi: 'Ứng dụng thu thập lượng lớn dữ liệu sinh trắc học và ngân hàng mà tội phạm mạng khai thác khi bảo mật lỏng lẻo.',
            ipa: '/ˌbaɪəʊˈmetrɪk/',
            collocations: ['banking records', 'security controls']
          },
          example: {
            title: 'Citizens fooled by cloned banking portals or fake police video calls suffer unauthorized account transfers.',
            vi: 'Người dân bị lừa bởi cổng ngân hàng giả mạo hoặc cuộc gọi video công an giả bị chuyển mất tiền trái phép.',
            ipa: '/kləʊnd ˈpɔːtlz/',
            collocations: ['cloned portals', 'unauthorized transfers']
          },
          result: {
            title: 'Consumers lose savings and hesitate to adopt helpful e-government or fintech tools.',
            vi: 'Người tiêu dùng mất tiền tiết kiệm và e ngại sử dụng các công cụ chính phủ số hay công nghệ tài chính hữu ích.',
            ipa: '/ˈfɪntek/',
            collocations: ['lose savings', 'fintech tools']
          }
        },
        {
          title: 'algorithmic bias and critical-thinking decline',
          vi: 'thiên kiến thuật toán và suy giảm tư duy độc lập',
          ipa: '/ˌælɡəˈrɪðmɪk ˈbaɪəs/',
          collocations: ['algorithmic bias', 'critical thinking'],
          claim: {
            title: 'Blind reliance on AI systems risks algorithmic bias and erodes human critical thinking.',
            vi: 'Tin cậy mù quáng vào hệ thống AI tiềm ẩn nguy cơ thiên kiến thuật toán và làm mai một tư duy phản biện của con người.',
            ipa: '/blaɪnd rɪˈlaɪəns/',
            collocations: ['algorithmic bias', 'human critical thinking']
          },
          why: {
            title: 'Automated models reproduce flaws in historical training data while effortless instant answers discourage deep research.',
            vi: 'Mô hình tự động sao chép sai lệch trong dữ liệu huấn luyện cũ trong khi câu trả lời tức thì làm người dùng lười nghiên cứu sâu.',
            ipa: '/ˈtreɪnɪŋ ˈdeɪtə/',
            collocations: ['training data', 'deep research']
          },
          example: {
            title: 'Students pasting unverified AI essay drafts directly into assignments fail to spot fabricated statistics.',
            vi: 'Sinh viên sao chép nguyên văn bản nháp AI chưa kiểm chứng vào bài tập không nhận ra các số liệu bịa đặt.',
            ipa: '/ˈfæbrɪkeɪtɪd/',
            collocations: ['unverified drafts', 'fabricated statistics']
          },
          result: {
            title: 'Misinformation spreads faster and graduates lose essential analytical judgment.',
            vi: 'Thông tin sai lệch lan truyền nhanh hơn và sinh viên tốt nghiệp đánh mất năng lực phán đoán phân tích thiết yếu.',
            ipa: '/ˌmɪsɪnfəˈmeɪʃn/',
            collocations: ['misinformation spreads', 'analytical judgment']
          }
        },
        {
          title: 'constant notifications cause distraction and anxiety',
          vi: 'thông báo liên tục gây xao nhãng và lo âu',
          ipa: '/dɪˈstrækʃn/',
          collocations: ['constant notifications', 'attention span'],
          claim: {
            title: 'Algorithmic feeds and constant smartphone alerts fragment attention spans and worsen mental fatigue.',
            vi: 'Nguồn cấp thuật toán và thông báo điện thoại liên tục làm phân mảnh sự tập trung và tăng mệt mỏi tinh thần.',
            ipa: '/əˈtenʃn spæn/',
            collocations: ['attention spans', 'mental fatigue']
          },
          why: {
            title: 'Social media platforms deliberately optimize autoplay videos and notifications to maximize screen hours.',
            vi: 'Các nền tảng mạng xã hội cố tình tối ưu video tự phát và thông báo để kéo dài tối đa thời gian nhìn màn hình.',
            ipa: '/ˈɔːtəʊpleɪ/',
            collocations: ['social media platforms', 'screen hours']
          },
          example: {
            title: 'Office staff checking chat pings every five minutes take nearly double the time to finish complex reports.',
            vi: 'Nhân viên văn phòng kiểm tra tin nhắn nhảy lên mỗi năm phút mất thời gian gấp đôi để hoàn thành báo cáo phức tạp.',
            ipa: '/tʃæt pɪŋz/',
            collocations: ['office staff', 'complex reports']
          },
          result: {
            title: 'Workplace accuracy suffers and teenagers feel rising sleep deprivation and social comparison stress.',
            vi: 'Độ chính xác công việc suy giảm và thanh thiếu niên gia tăng tình trạng thiếu ngủ lẫn áp lực so sánh xã hội.',
            ipa: '/sliːp ˌdeprɪˈveɪʃn/',
            collocations: ['workplace accuracy', 'sleep deprivation']
          }
        }
      ]
    }
  };

  function resolveTopicBlueprint(topicPrompt) {
    const q = String(topicPrompt || '').toLowerCase().trim();
    if (!q) return { key: 'education', blueprint: TOPIC_BLUEPRINTS.education, customName: null };

    if (q.includes('educat') || q.includes('school') || q.includes('learn') || q.includes('study') || q.includes('universit')) {
      return { key: 'education', blueprint: TOPIC_BLUEPRINTS.education, customName: topicPrompt };
    }
    if (q.includes('tour') || q.includes('travel') || q.includes('cultur') || q.includes('holiday') || q.includes('heritage')) {
      return { key: 'tourism', blueprint: TOPIC_BLUEPRINTS.tourism, customName: topicPrompt };
    }
    if (q.includes('tech') || q.includes('ai') || q.includes('digital') || q.includes('internet') || q.includes('social') || q.includes('phone') || q.includes('computer')) {
      return { key: 'technology', blueprint: TOPIC_BLUEPRINTS.technology, customName: topicPrompt };
    }

    const DataMod = getDataModule();
    if (DataMod && Array.isArray(DataMod.STARTER_TOPICS)) {
      const matchedStarter = DataMod.STARTER_TOPICS.find(t => {
        const hay = `${t.name} ${t.viName} ${t.description || ''}`.toLowerCase();
        return hay.includes(q) || q.split(/\s+/).some(w => w.length >= 4 && hay.includes(w));
      });
      if (matchedStarter) {
        const advBranch = (matchedStarter.root.children || []).find(b => b.branchGroup === 'advantages');
        const disBranch = (matchedStarter.root.children || []).find(b => b.branchGroup === 'disadvantages');
        const extractArgs = (branch) => ((branch && branch.children) || []).map(arg => {
          const kids = arg.children || [];
          const byType = (type) => kids.find(k => k.nodeType === type) || {};
          return {
            title: arg.title,
            vi: arg.vi,
            ipa: arg.ipa,
            collocations: arg.collocations,
            claim: byType('claim'),
            why: byType('why'),
            example: byType('example'),
            result: byType('result')
          };
        });
        return {
          key: matchedStarter.id,
          customName: topicPrompt,
          blueprint: {
            name: matchedStarter.name,
            viName: matchedStarter.viName,
            icon: matchedStarter.icon,
            ipa: matchedStarter.root.ipa,
            collocations: matchedStarter.root.collocations,
            advantages: extractArgs(advBranch),
            disadvantages: extractArgs(disBranch)
          }
        };
      }
    }

    // Dynamic domain-grounded blueprint for arbitrary custom topic prompts
    const cleanTopic = String(topicPrompt).trim();
    const lowerTopic = cleanTopic.toLowerCase();
    return {
      key: 'custom',
      customName: cleanTopic,
      blueprint: {
        name: cleanTopic,
        viName: `Chủ đề: ${cleanTopic}`,
        icon: '🌟',
        ipa: '/ˈtɒpɪk/',
        collocations: [lowerTopic, 'daily efficiency', 'long-term impact'],
        advantages: [
          {
            title: `practical convenience of ${lowerTopic}`,
            vi: `tính tiện lợi thực tế của ${cleanTopic}`,
            ipa: '/kənˈviːniəns/',
            collocations: ['practical convenience', lowerTopic],
            claim: {
              title: `Adopting ${lowerTopic} brings practical convenience and saves valuable daily time.`,
              vi: `Việc áp dụng ${cleanTopic} mang lại sự tiện lợi thiết thực và tiết kiệm thời gian quý báu hằng ngày.`,
              ipa: '/ˈpræktɪkl kənˈviːniəns/',
              collocations: ['practical convenience', 'valuable time']
            },
            why: {
              title: `Streamlined routines around ${lowerTopic} reduce manual effort and simplify everyday planning.`,
              vi: `Quy trình tinh gọn xoay quanh ${cleanTopic} giúp giảm công sức thủ công và đơn giản hóa việc lập kế hoạch hằng ngày.`,
              ipa: '/ˈstriːmlaɪnd ruːˈtiːnz/',
              collocations: ['streamlined routines', 'everyday planning']
            },
            example: {
              title: `Busy households and office staff using ${lowerTopic} regularly save several hours each week for rest.`,
              vi: `Các gia đình bận rộn và nhân viên văn phòng áp dụng ${cleanTopic} thường xuyên tiết kiệm nhiều giờ mỗi tuần để nghỉ ngơi.`,
              ipa: '/ˈbɪzi ˈhaʊshəʊldz/',
              collocations: ['busy households', 'office staff']
            },
            result: {
              title: 'Daily productivity improves while families enjoy healthier work-life balance.',
              vi: 'Năng suất hằng ngày được cải thiện trong khi các gia đình tận hưởng sự cân bằng công việc và cuộc sống tốt hơn.',
              ipa: '/ˈwɜːk laɪf ˈbæləns/',
              collocations: ['daily productivity', 'work-life balance']
            }
          },
          {
            title: `broader opportunities created by ${lowerTopic}`,
            vi: `cơ hội rộng mở hơn từ ${cleanTopic}`,
            ipa: '/ˌɒpəˈtjuːnətiz/',
            collocations: ['broader opportunities', 'skill growth'],
            claim: {
              title: `Engaging with ${lowerTopic} opens broader opportunities for learning, connection, and economic growth.`,
              vi: `Tiếp cận ${cleanTopic} mở ra nhiều cơ hội rộng lớn hơn cho học tập, kết nối và phát triển kinh tế.`,
              ipa: '/ˌiːkəˈnɒmɪk ɡrəʊθ/',
              collocations: ['broader opportunities', 'economic growth']
            },
            why: {
              title: `Lower barriers to participation allow students and workers across regions to share ideas and resources.`,
              vi: `Rào cản tham gia thấp hơn giúp học sinh và người lao động ở nhiều vùng miền chia sẻ ý tưởng và nguồn lực.`,
              ipa: '/ˌpɑːtɪsɪˈpeɪʃn/',
              collocations: ['lower barriers', 'share resources']
            },
            example: {
              title: `Local community centers running workshops on ${lowerTopic} attract youths and retirees eager to learn new skills.`,
              vi: `Các trung tâm cộng đồng địa phương tổ chức hội thảo về ${cleanTopic} thu hút cả thanh niên lẫn người nghỉ hưu ham học kỹ năng mới.`,
              ipa: '/kəˈmjuːnəti ˈsentəz/',
              collocations: ['community centers', 'new skills']
            },
            result: {
              title: 'Neighborhoods grow more innovative and citizens become better prepared for changing job markets.',
              vi: 'Cộng đồng trở nên đổi mới hơn và người dân sẵn sàng hơn trước thị trường việc làm biến động.',
              ipa: '/ˈdʒɒb ˈmɑːkɪts/',
              collocations: ['job markets', 'more innovative']
            }
          },
          {
            title: `higher quality and informed choices in ${lowerTopic}`,
            vi: `chất lượng cao hơn và lựa chọn sáng suốt về ${cleanTopic}`,
            ipa: '/ɪnˈfɔːmd tʃɔɪsɪz/',
            collocations: ['informed choices', 'higher standards'],
            claim: {
              title: `Well-structured approaches to ${lowerTopic} raise quality standards and empower informed choices.`,
              vi: `Cách tiếp cận bài bản đối với ${cleanTopic} nâng cao tiêu chuẩn chất lượng và giúp đưa ra lựa chọn sáng suốt.`,
              ipa: '/ˈkwɒləti ˈstændədz/',
              collocations: ['quality standards', 'informed choices']
            },
            why: {
              title: `Clear guidelines and transparent comparisons encourage providers to improve reliability and safety.`,
              vi: 'Hướng dẫn rõ ràng và so sánh minh bạch thúc đẩy các đơn vị cung cấp nâng cao độ tin cậy và an toàn.',
              ipa: '/rɪˌlaɪəˈbɪləti/',
              collocations: ['clear guidelines', 'transparent comparisons']
            },
            example: {
              title: `Consumers checking verified standards before choosing ${lowerTopic} options consistently receive durable services.`,
              vi: 'Người tiêu dùng kiểm tra tiêu chuẩn xác thực trước khi lựa chọn ${cleanTopic} luôn nhận được dịch vụ bền vững.',
              ipa: '/ˈdjʊərəbl ˈsɜːvɪsɪz/',
              collocations: ['verified standards', 'durable services']
            },
            result: {
              title: 'Public satisfaction rises while wasteful trial-and-error expenses drop noticeably.',
              vi: 'Sự hài lòng của cộng đồng tăng lên trong khi chi phí thử nghiệm lãng phí giảm rõ rệt.',
              ipa: '/ˌsætɪsˈfækʃn/',
              collocations: ['public satisfaction', 'wasteful expenses']
            }
          }
        ],
        disadvantages: [
          {
            title: `financial costs and unequal access to ${lowerTopic}`,
            vi: `chi phí cao và bất bình đẳng tiếp cận ${cleanTopic}`,
            ipa: '/ʌnˈiːkwəl ˈækses/',
            collocations: ['financial costs', 'unequal access'],
            claim: {
              title: `High upfront costs around ${lowerTopic} risk widening inequality between affluent and modest households.`,
              vi: `Chi phí ban đầu cao quanh ${cleanTopic} có nguy cơ nới rộng bất bình đẳng giữa hộ khá giả và hộ thu nhập khiêm tốn.`,
              ipa: '/ˌɪnɪˈkwɒləti/',
              collocations: ['upfront costs', 'widening inequality']
            },
            why: {
              title: `Premium equipment, fees, or training remain out of reach for low-income families without public subsidies.`,
              vi: 'Thiết bị cao cấp, lệ phí hoặc đào tạo vẫn vượt khả năng của các gia đình thu nhập thấp nếu thiếu hỗ trợ công.',
              ipa: '/ˈsʌbsədiz/',
              collocations: ['low-income families', 'public subsidies']
            },
            example: {
              title: `Rural families earning average wages often postpone upgrading ${lowerTopic} resources due to urgent living bills.`,
              vi: 'Các gia đình nông thôn thu nhập trung bình thường phải trì hoãn nâng cấp ${cleanTopic} vì các hóa đơn sinh hoạt cấp thiết.',
              ipa: '/ˈævərɪdʒ weɪdʒɪz/',
              collocations: ['average wages', 'living bills']
            },
            result: {
              title: 'Disadvantaged groups fall further behind unless affordable community programs bridge the gap.',
              vi: 'Nhóm yếu thế bị tụt lại phía sau trừ khi các chương trình cộng đồng giá phải chăng thu hẹp khoảng cách.',
              ipa: '/ˌdɪsədˈvɑːntɪdʒd/',
              collocations: ['disadvantaged groups', 'bridge the gap']
            }
          },
          {
            title: `over-reliance and reduced personal interaction`,
            vi: `phụ thuộc quá mức và giảm tương tác trực tiếp`,
            ipa: '/ˌəʊvərɪˈlaɪəns/',
            collocations: ['over-reliance', 'personal interaction'],
            claim: {
              title: `Excessive reliance on ${lowerTopic} can weaken independent habits and face-to-face communication.`,
              vi: 'Sự phụ thuộc quá mức vào ${cleanTopic} có thể làm suy yếu thói quen tự chủ và giao tiếp trực diện.',
              ipa: '/ˌfeɪs tə ˈfeɪs/',
              collocations: ['excessive reliance', 'face-to-face communication']
            },
            why: {
              title: 'Defaulting to convenient shortcuts replaces patience, active problem-solving, and neighborhood conversations.',
              vi: 'Thói quen chọn đường tắt tiện lợi dần thay thế sự kiên nhẫn, tự giải quyết vấn đề và trò chuyện láng giềng.',
              ipa: '/kənˈviːniənt ˈʃɔːtkʌts/',
              collocations: ['active problem-solving', 'convenient shortcuts']
            },
            example: {
              title: `Young adults spending every evening absorbed in ${lowerTopic} routines talk less openly with family at dinner.`,
              vi: 'Người trẻ dành mọi buổi tối mải mê với ${cleanTopic} thường ít trò chuyện cởi mở với gia đình trong bữa cơm.',
              ipa: '/əbˈzɔːbd/',
              collocations: ['young adults', 'family at dinner']
            },
            result: {
              title: 'Social isolation increases quietly and practical real-world resilience declines over time.',
              vi: 'Sự cô lập xã hội gia tăng âm thầm và khả năng thích ứng thực tế giảm dần theo thời gian.',
              ipa: '/ˌaɪsəˈleɪʃn/',
              collocations: ['social isolation', 'real-world resilience']
            }
          },
          {
            title: `unmanaged side effects and quality risks`,
            vi: 'tác động phụ khó kiểm soát và rủi ro chất lượng',
            ipa: '/saɪd ɪˈfekts/',
            collocations: ['quality risks', 'lack of regulation'],
            claim: {
              title: `Unregulated expansion of ${lowerTopic} introduces safety hazards, stress, or hidden waste.`,
              vi: 'Việc mở rộng thiếu kiểm soát quanh ${cleanTopic} gây ra rủi ro an toàn, căng thẳng hoặc lãng phí tiềm ẩn.',
              ipa: '/ˈseɪfti ˈhæzədz/',
              collocations: ['safety hazards', 'unregulated expansion']
            },
            why: {
              title: 'Rapid adoption often outpaces clear standards, consumer protection, and long-term impact checks.',
              vi: 'Tốc độ phổ biến nhanh thường đi trước các tiêu chuẩn rõ ràng, bảo vệ người dùng và kiểm định tác động dài hạn.',
              ipa: '/kənˈsjuːmə prəˈtekʃn/',
              collocations: ['clear standards', 'consumer protection']
            },
            example: {
              title: `First-time users following unverified advice on ${lowerTopic} sometimes waste money on unreliable providers.`,
              vi: 'Người dùng lần đầu làm theo lời khuyên thiếu kiểm chứng về ${cleanTopic} đôi khi tốn tiền vào đơn vị kém uy tín.',
              ipa: '/ˌʌnˈverɪfaɪd/',
              collocations: ['unverified advice', 'unreliable providers']
            },
            result: {
              title: 'Public skepticism grows until transparent rules and user education restore confidence.',
              vi: 'Sự hoài nghi của công chúng tăng lên cho đến khi quy định minh bạch và giáo dục người dùng khôi phục niềm tin.',
              ipa: '/ˈskeptɪsɪzəm/',
              collocations: ['transparent rules', 'restore confidence']
            }
          }
        ]
      }
    };
  }

  /* ==========================================================================
     CEFR Level Adaptation Helpers (A1–C2)
     ========================================================================== */
  function lowerFirst(str) {
    const s = String(str || '').trim();
    if (!s) return '';
    return s.charAt(0).toLowerCase() + s.slice(1);
  }

  function stripKnownPrefix(str, prefixes) {
    let out = String(str || '').trim();
    for (let i = 0; i < prefixes.length; i++) {
      const p = prefixes[i];
      if (out.toLowerCase().startsWith(p.toLowerCase())) {
        out = out.slice(p.length).trim();
        break;
      }
    }
    return out;
  }

  function adaptStepTextToCefr(stepType, text, viText, level) {
    const prof = CEFR_PROFILES[level] || CEFR_PROFILES.B2;
    const rawEn = String(text || '').trim();
    const rawVi = String(viText || '').trim();
    if (!rawEn) return { title: '', vi: rawVi };

    const enPrefixes = [
      'This is because ', 'The main reason is that ', 'This occurs because ',
      'This is largely because ', 'This stems from the fact that ', 'The underlying mechanism is that ',
      'For example, ', 'For instance, ', 'A practical example is that ',
      'A concrete illustration is that ', 'To illustrate this mechanism, ', 'A compelling real-world illustration is that ',
      'So ', 'As a result, ', 'Therefore, ', 'Consequently, ',
      'As a direct consequence, ', 'Inevitably, this culminates in the outcome that '
    ];
    const viPrefixes = [
      'Điều này là vì ', 'Lý do chính là ', 'Điều này xảy ra bởi vì ',
      'Nguyên nhân chủ yếu là do ', 'Điều này bắt nguồn từ thực tế rằng ', 'Cơ chế cốt lõi đằng sau là ',
      'Ví dụ, ', 'Chẳng hạn, ', 'Một ví dụ thực tế là ',
      'Một minh chứng cụ thể là ', 'Để minh họa cơ chế này, ', 'Một minh chứng thực tiễn thuyết phục là ',
      'Vì vậy, ', 'Kết quả là ', 'Do đó, ', 'Hệ quả là ',
      'Hệ quả trực tiếp là ', 'Tất yếu, điều này dẫn tới hệ quả rằng '
    ];

    const coreEn = stripKnownPrefix(rawEn, enPrefixes);
    const coreVi = stripKnownPrefix(rawVi, viPrefixes);

    if (stepType === 'why') {
      return {
        title: `${prof.whyPrefix}${lowerFirst(coreEn)}`,
        vi: coreVi ? `${prof.viWhyPrefix}${lowerFirst(coreVi)}` : rawVi
      };
    }
    if (stepType === 'example') {
      return {
        title: `${prof.examplePrefix}${lowerFirst(coreEn)}`,
        vi: coreVi ? `${prof.viExamplePrefix}${lowerFirst(coreVi)}` : rawVi
      };
    }
    if (stepType === 'result') {
      return {
        title: `${prof.resultPrefix}${lowerFirst(coreEn)}`,
        vi: coreVi ? `${prof.viResultPrefix}${lowerFirst(coreVi)}` : rawVi
      };
    }
    return { title: rawEn, vi: rawVi };
  }

  function adaptArgumentSpecToCefr(argSpec, level) {
    const targetLevel = CEFR_LEVELS.includes(level) ? level : 'B2';
    const adapted = JSON.parse(JSON.stringify(argSpec));
    adapted.level = targetLevel;

    ['claim', 'why', 'example', 'result'].forEach(step => {
      const node = adapted[step] || {};
      const res = adaptStepTextToCefr(step, node.title, node.vi, targetLevel);
      node.title = res.title;
      node.vi = res.vi;
      node.level = targetLevel;
      adapted[step] = node;
    });

    return adapted;
  }

  function generateArgumentCwerDraft(argTitle, argVi, branchGroup, level, topicName) {
    const DataMod = getDataModule();
    const targetLevel = CEFR_LEVELS.includes(level) ? level : 'B2';
    const cleanTitle = String(argTitle || 'this factor').trim();
    const cleanVi = String(argVi || 'yếu tố này').trim();
    const cleanTopic = String(topicName || 'modern life').trim();
    const isAdv = branchGroup !== 'disadvantages';

    const baseDraft = isAdv
      ? {
          claim: {
            title: `${cleanTitle.charAt(0).toUpperCase() + cleanTitle.slice(1)} delivers clear benefits within ${cleanTopic.toLowerCase()}.`,
            vi: `${cleanVi} mang lại lợi ích rõ rệt trong chủ đề ${cleanTopic}.`,
            ipa: '/ˈbenɪfɪts/',
            collocations: [cleanTitle, 'clear benefits']
          },
          why: {
            title: `This factor directly improves efficiency, convenience, and long-term outcomes for everyday users.`,
            vi: `yếu tố này trực tiếp nâng cao hiệu quả, sự tiện lợi và kết quả dài hạn cho người dùng hằng ngày.`,
            ipa: '/ɪˈfɪʃnsi/',
            collocations: ['improves efficiency', 'long-term outcomes']
          },
          example: {
            title: `Students and working families applying ${cleanTitle.toLowerCase()} in weekly routines report noticeable time and cost savings.`,
            vi: `học sinh và các gia đình đi làm áp dụng ${cleanVi.toLowerCase()} trong sinh hoạt hằng tuần ghi nhận sự tiết kiệm rõ rệt về thời gian và chi phí.`,
            ipa: '/ˈwiːkli ruːˈtiːnz/',
            collocations: ['working families', 'cost savings']
          },
          result: {
            title: `overall quality of life strengthens and communities gain sustainable momentum.`,
            vi: `chất lượng cuộc sống chung được nâng cao và cộng đồng có thêm động lực phát triển bền vững.`,
            ipa: '/ˈkwɒləti ɒv laɪf/',
            collocations: ['quality of life', 'sustainable momentum']
          }
        }
      : {
          claim: {
            title: `${cleanTitle.charAt(0).toUpperCase() + cleanTitle.slice(1)} poses noticeable drawbacks within ${cleanTopic.toLowerCase()}.`,
            vi: `${cleanVi} đặt ra những bất cập đáng chú ý trong chủ đề ${cleanTopic}.`,
            ipa: '/ˈdrɔːbæks/',
            collocations: [cleanTitle, 'noticeable drawbacks']
          },
          why: {
            title: `Without proper safeguards, this problem increases stress, hidden costs, or inequality among participants.`,
            vi: `nếu thiếu biện pháp kiểm soát phù hợp, vấn đề này làm gia tăng căng thẳng, chi phí ẩn hoặc bất bình đẳng.`,
            ipa: '/ˈseɪfɡɑːdz/',
            collocations: ['proper safeguards', 'hidden costs']
          },
          example: {
            title: `First-time users and lower-income households encountering ${cleanTitle.toLowerCase()} often struggle without external guidance.`,
            vi: `người dùng mới và các hộ thu nhập thấp khi gặp phải ${cleanVi.toLowerCase()} thường chật vật nếu thiếu sự hướng dẫn.`,
            ipa: '/ˈhaʊshəʊldz/',
            collocations: ['lower-income households', 'external guidance']
          },
          result: {
            title: `long-term trust declines and targeted regulations become necessary to protect vulnerable people.`,
            vi: `niềm tin dài hạn suy giảm và cần có quy định phù hợp để bảo vệ những người dễ bị tổn thương.`,
            ipa: '/ˌredʒuˈleɪʃnz/',
            collocations: ['long-term trust', 'targeted regulations']
          }
        };

    const adapted = {};
    ['claim', 'why', 'example', 'result'].forEach(step => {
      const res = adaptStepTextToCefr(step, baseDraft[step].title, baseDraft[step].vi, targetLevel);
      adapted[step] = Object.assign({}, baseDraft[step], res, { level: targetLevel });
    });

    if (DataMod && DataMod.isResultRepeatingClaim(adapted.claim.title, adapted.result.title)) {
      adapted.result.title = isAdv
        ? `${CEFR_PROFILES[targetLevel].resultPrefix}communities experience stronger wellbeing and measurable socioeconomic stability.`
        : `${CEFR_PROFILES[targetLevel].resultPrefix}public institutions must intervene with protective rules and financial support.`;
    }

    return adapted;
  }

  /* ==========================================================================
     Auto-Repair & Pre-Save / Pre-Display Validation Engine
     ========================================================================== */
  function autoRepairTopicMindMap(topic, options) {
    const DataMod = getDataModule();
    if (!DataMod) return topic;

    const opts = options || {};
    const targetLevel = CEFR_LEVELS.includes(opts.level || topic?.level) ? (opts.level || topic.level) : 'B2';
    const promptName = opts.topicPrompt || topic?.name || topic?.root?.title || 'English Topic';
    const resolved = resolveTopicBlueprint(promptName);
    const bp = resolved.blueprint;

    const repaired = JSON.parse(JSON.stringify(topic || {}));
    repaired.id = repaired.id || ('topic_' + Math.random().toString(36).slice(2, 9));
    repaired.name = String(repaired.name || bp.name || promptName).trim();
    repaired.viName = String(repaired.viName || bp.viName || `Chủ đề: ${repaired.name}`).trim();
    repaired.icon = repaired.icon || bp.icon || '🌟';
    repaired.category = repaired.category || 'vocab';
    repaired.level = targetLevel;

    if (!repaired.root || typeof repaired.root !== 'object') {
      repaired.root = {};
    }
    const root = repaired.root;
    root.id = root.id || `${repaired.id}-root`;
    root.title = String(root.title || repaired.name).trim();
    root.vi = String(root.vi || repaired.viName).trim();
    root.ipa = String(root.ipa || bp.ipa || '/ˈtɒpɪk/').trim();
    root.tone = 'blue';
    root.nodeType = 'topic';
    root.level = targetLevel;
    root.collocations = Array.isArray(root.collocations) && root.collocations.length
      ? root.collocations
      : (bp.collocations || [root.title]);
    root.children = Array.isArray(root.children) ? root.children : [];

    function findOrCreateMainBranch(group) {
      const isAdv = group === 'advantages';
      let branch = root.children.find(c =>
        c.nodeType === group ||
        c.branchGroup === group ||
        (isAdv ? /\badvantage|benefit|pros?\b/i.test(c.title || '') : /\bdisadvantage|drawback|cons?\b/i.test(c.title || ''))
      );
      if (!branch) {
        branch = {
          id: `${repaired.id}-${isAdv ? 'adv' : 'dis'}`,
          title: isAdv ? 'Advantages' : 'Disadvantages',
          vi: isAdv ? 'Ưu điểm & Lợi ích' : 'Nhược điểm & Bất lợi',
          ipa: isAdv ? '/ədˈvɑːntɪdʒɪz/' : '/ˌdɪsədˈvɑːntɪdʒɪz/',
          pos: 'category',
          level: targetLevel,
          tone: isAdv ? 'mint' : 'coral',
          tag: isAdv ? 'pro' : 'con',
          nodeType: group,
          branchGroup: group,
          icon: isAdv ? '🟢' : '🔴',
          collocations: isAdv ? ['significant advantages', 'key benefits'] : ['major drawbacks', 'potential challenges'],
          children: []
        };
        root.children.push(branch);
      }
      branch.nodeType = group;
      branch.branchGroup = group;
      branch.tone = isAdv ? 'mint' : 'coral';
      branch.tag = isAdv ? 'pro' : 'con';
      branch.icon = isAdv ? '🟢' : '🔴';
      branch.title = String(branch.title || (isAdv ? 'Advantages' : 'Disadvantages')).trim();
      branch.vi = String(branch.vi || (isAdv ? 'Ưu điểm & Lợi ích' : 'Nhược điểm & Bất lợi')).trim();
      branch.ipa = String(branch.ipa || (isAdv ? '/ədˈvɑːntɪdʒɪz/' : '/ˌdɪsədˈvɑːntɪdʒɪz/')).trim();
      branch.collocations = Array.isArray(branch.collocations) && branch.collocations.length
        ? branch.collocations
        : (isAdv ? ['significant advantages'] : ['major drawbacks']);
      branch.children = Array.isArray(branch.children) ? branch.children : [];
      return branch;
    }

    const advBranch = findOrCreateMainBranch('advantages');
    const disBranch = findOrCreateMainBranch('disadvantages');
    // Keep Advantages and Disadvantages as primary children (preserve any extra branches only after or keep clean)
    const extraBranches = root.children.filter(c => c !== advBranch && c !== disBranch);
    root.children = [advBranch, disBranch].concat(extraBranches);

    const seenArgTitles = new Set();

    function repairBranchArguments(branch, group, blueprintArgs) {
      const isAdv = group === 'advantages';
      const tone = isAdv ? 'mint' : 'coral';

      // Repair existing arguments
      const repairedArgs = [];
      (branch.children || []).forEach((arg, idx) => {
        const fallbackSpec = blueprintArgs[idx % blueprintArgs.length];
        const argId = arg.id || `${repaired.id}-${isAdv ? 'adv' : 'dis'}-${idx + 1}`;
        let argTitle = String(arg.title || '').trim();
        let argVi = String(arg.vi || '').trim();
        if (!argTitle) argTitle = fallbackSpec.title;
        if (!argVi) argVi = fallbackSpec.vi;

        // Deduplicate if repeated
        const normT = argTitle.toLowerCase();
        if (seenArgTitles.has(normT)) {
          const unused = blueprintArgs.find(b => !seenArgTitles.has(b.title.toLowerCase()));
          if (unused) {
            argTitle = unused.title;
            argVi = unused.vi;
          } else {
            argTitle = `${argTitle} (aspect ${idx + 1})`;
          }
        }
        seenArgTitles.add(argTitle.toLowerCase());

        const generatedCwer = generateArgumentCwerDraft(argTitle, argVi, group, targetLevel, repaired.name);
        const existingKids = Array.isArray(arg.children) ? arg.children : [];

        const repairedCwer = DataMod.REQUIRED_CHILD_TYPES.map((stepType, sIdx) => {
          const meta = DataMod.STEP_META[stepType];
          const match = existingKids.find(k =>
            k.nodeType === stepType ||
            String(k.stepLabel || '').toLowerCase() === stepType
          );
          const fallbackStep = generatedCwer[stepType];

          let title = match ? String(match.title || '').trim() : '';
          let vi = match ? String(match.vi || '').trim() : '';
          let ipa = match ? String(match.ipa || '').trim() : '';
          let collocs = match && Array.isArray(match.collocations) && match.collocations.length
            ? match.collocations.filter(Boolean)
            : [];

          if (!title) title = fallbackStep.title;
          if (!vi) vi = fallbackStep.vi;
          if (!ipa) ipa = fallbackStep.ipa || '/ˈɪŋɡlɪʃ/';
          if (!collocs.length) collocs = fallbackStep.collocations || [argTitle];

          if (stepType === 'example' && DataMod.isVagueExample(title)) {
            title = fallbackStep.title;
            vi = fallbackStep.vi;
          }

          return {
            id: (match && match.id) || `${argId}-${stepType}`,
            title,
            vi,
            ipa,
            pos: (match && match.pos) || fallbackStep.pos || stepType,
            level: (match && match.level) || targetLevel,
            tag: isAdv ? 'pro' : 'con',
            tone,
            nodeType: stepType,
            branchGroup: group,
            stepLabel: meta.label,
            icon: meta.icon,
            note: (match && match.note) || `${meta.label}: ${title}`,
            examples: (match && Array.isArray(match.examples) && match.examples.length) ? match.examples : [{ en: title, vi }],
            collocations: collocs
          };
        });

        // Ensure Result does not repeat Claim or any other step
        const claimNode = repairedCwer[0];
        const resultNode = repairedCwer[3];
        if (DataMod.isResultRepeatingClaim(claimNode.title, resultNode.title)) {
          resultNode.title = generatedCwer.result.title;
          resultNode.vi = generatedCwer.result.vi;
        }

        repairedArgs.push(Object.assign({}, arg, {
          id: argId,
          title: argTitle,
          vi: argVi,
          ipa: String(arg.ipa || fallbackSpec.ipa || '/ˈɑːɡjumənt/').trim(),
          level: arg.level || targetLevel,
          tone,
          tag: isAdv ? 'pro' : 'con',
          nodeType: 'argument',
          role: isAdv ? 'advantage' : 'disadvantage',
          branchGroup: group,
          icon: isAdv ? '✅' : '⚠️',
          collocations: (Array.isArray(arg.collocations) && arg.collocations.length) ? arg.collocations : (fallbackSpec.collocations || [argTitle]),
          children: repairedCwer
        }));
      });

      // Fill up to at least 3 distinct arguments if fewer than 3
      let cursor = 0;
      while (repairedArgs.length < 3) {
        const candidate = blueprintArgs.find(b => !seenArgTitles.has(b.title.toLowerCase())) || blueprintArgs[cursor % blueprintArgs.length];
        cursor++;
        const adaptedSpec = adaptArgumentSpecToCefr(candidate, targetLevel);
        if (seenArgTitles.has(adaptedSpec.title.toLowerCase())) {
          adaptedSpec.title = `${adaptedSpec.title} (point ${repairedArgs.length + 1})`;
        }
        seenArgTitles.add(adaptedSpec.title.toLowerCase());
        adaptedSpec.id = `${repaired.id}-${isAdv ? 'adv' : 'dis'}-${repairedArgs.length + 1}-${Math.random().toString(36).slice(2, 5)}`;
        repairedArgs.push(DataMod.buildArgumentNode(adaptedSpec, group, tone, repairedArgs.length));
      }

      branch.children = repairedArgs;
    }

    repairBranchArguments(advBranch, 'advantages', bp.advantages);
    repairBranchArguments(disBranch, 'disadvantages', bp.disadvantages);

    const normalized = DataMod.normalizeTopics([repaired])[0];
    DataMod.validateTopicMindMap(normalized);
    return normalized;
  }

  function buildValidatedTopicMindMap(params) {
    const DataMod = getDataModule();
    const level = CEFR_LEVELS.includes(params.level) ? params.level : 'B2';
    const topicPrompt = String(params.topicPrompt || 'Education & Lifelong Learning').trim();
    const resolved = resolveTopicBlueprint(topicPrompt);
    const bp = resolved.blueprint;

    const topicTitle = resolved.customName && resolved.key === 'custom'
      ? resolved.customName
      : (params.topicPrompt ? `${params.topicPrompt}` : bp.name);

    const adaptedAdvantages = bp.advantages.map((a, idx) =>
      Object.assign(adaptArgumentSpecToCefr(a, level), {
        id: `gen-adv-${idx + 1}-${Math.random().toString(36).slice(2, 5)}`
      })
    );
    const adaptedDisadvantages = bp.disadvantages.map((d, idx) =>
      Object.assign(adaptArgumentSpecToCefr(d, level), {
        id: `gen-dis-${idx + 1}-${Math.random().toString(36).slice(2, 5)}`
      })
    );

    const rawTopic = DataMod.buildMandatoryTopic({
      id: 'topic_' + Math.random().toString(36).slice(2, 9),
      name: `${topicTitle} (${level})`,
      viName: bp.viName || `Chủ đề: ${topicTitle}`,
      icon: bp.icon || '🌟',
      category: 'vocab',
      level,
      description: `CEFR ${level} structured mind map for ${topicTitle} with Advantages, Disadvantages, Claim, Why, Example, and Result nodes.`,
      rootTitle: topicTitle,
      rootVi: bp.viName || topicTitle,
      rootIpa: bp.ipa || '/ˈtɒpɪk/',
      rootCollocations: bp.collocations || [topicTitle],
      advantages: adaptedAdvantages,
      disadvantages: adaptedDisadvantages
    });

    let normalized = DataMod.normalizeTopics([rawTopic])[0];
    let check = DataMod.validateTopicMindMap(normalized);
    if (!check.valid) {
      normalized = autoRepairTopicMindMap(normalized, { level, topicPrompt });
      check = DataMod.validateTopicMindMap(normalized);
    }
    return { topic: normalized, validation: check };
  }

  function adaptTopicToCefr(topic, targetLevel) {
    const DataMod = getDataModule();
    const level = CEFR_LEVELS.includes(targetLevel) ? targetLevel : 'B2';
    if (!DataMod || !topic || !topic.root) return topic;

    const clone = JSON.parse(JSON.stringify(topic));
    clone.level = level;
    clone.root.level = level;

    (clone.root.children || []).forEach(branch => {
      branch.level = level;
      (branch.children || []).forEach(arg => {
        arg.level = level;
        (arg.children || []).forEach(stepNode => {
          stepNode.level = level;
          const stepType = stepNode.nodeType;
          if (['claim', 'why', 'example', 'result'].includes(stepType)) {
            const adapted = adaptStepTextToCefr(stepType, stepNode.title, stepNode.vi, level);
            stepNode.title = adapted.title;
            stepNode.vi = adapted.vi;
            stepNode.examples = [{ en: adapted.title, vi: adapted.vi }];
          }
        });
      });
    });

    return autoRepairTopicMindMap(clone, { level, topicPrompt: clone.name });
  }

  /* ==========================================================================
     Speaking & Writing Answer Generator from Selected Branches
     ========================================================================== */
  function generateSpeakingAndWritingAnswers(topic, options) {
    if (!topic || !topic.root) {
      return {
        speaking: { title: 'No topic selected', en: '', vi: '', vocabList: [] },
        writing: { title: 'No topic selected', en: '', vi: '', wordCount: 0, vocabList: [] }
      };
    }

    const opts = options || {};
    const level = CEFR_LEVELS.includes(opts.level) ? opts.level : (topic.level || 'B2');
    const prof = CEFR_PROFILES[level] || CEFR_PROFILES.B2;
    const selectedIds = Array.isArray(opts.selectedArgumentIds) && opts.selectedArgumentIds.length
      ? new Set(opts.selectedArgumentIds)
      : null;
    const branchFilter = opts.branchFilter || 'both';

    const advBranch = (topic.root.children || []).find(b => b.branchGroup === 'advantages' || b.nodeType === 'advantages');
    const disBranch = (topic.root.children || []).find(b => b.branchGroup === 'disadvantages' || b.nodeType === 'disadvantages');

    const pickArgs = (branch, group) => {
      if (!branch || !Array.isArray(branch.children)) return [];
      if (branchFilter !== 'both' && branchFilter !== group && !selectedIds) return [];
      return branch.children.filter(arg => {
        if (selectedIds) return selectedIds.has(arg.id);
        return true;
      });
    };

    const chosenAdvantages = pickArgs(advBranch, 'advantages');
    const chosenDisadvantages = pickArgs(disBranch, 'disadvantages');
    const allChosen = chosenAdvantages.concat(chosenDisadvantages);

    const vocabMap = new Map();
    const collectVocab = (node) => {
      if (!node) return;
      (node.collocations || []).forEach((col, i) => {
        const key = String(col).toLowerCase().trim();
        if (key && !vocabMap.has(key)) {
          vocabMap.set(key, {
            term: col,
            ipa: (node.vocabEntries && node.vocabEntries[i]?.ipa) || node.ipa || '',
            vi: (node.vocabEntries && node.vocabEntries[i]?.vi) || node.vi || ''
          });
        }
      });
    };

    function formatArgumentParagraph(arg, idx, isAdvantage, isSpeaking) {
      const kids = arg.children || [];
      const getStep = (t) => kids.find(k => k.nodeType === t) || {};
      const c = getStep('claim');
      const w = getStep('why');
      const e = getStep('example');
      const r = getStep('result');

      [arg, c, w, e, r].forEach(collectVocab);

      const linker = isSpeaking
        ? (idx === 0 ? 'First of all,' : (isAdvantage ? 'Another clear benefit is that' : 'On the downside,'))
        : (idx === 0
            ? (isAdvantage ? 'To begin with,' : 'On the other hand,')
            : (isAdvantage ? 'Furthermore,' : 'In addition,'));

      const enParts = [
        `${linker} ${lowerFirst(c.title || arg.title)}`,
        w.title || '',
        e.title || '',
        r.title || ''
      ].filter(Boolean);

      const viLinker = idx === 0
        ? (isAdvantage ? 'Trước hết,' : 'Ở chiều ngược lại,')
        : (isAdvantage ? 'Thêm vào đó,' : 'Ngoài ra,');
      const viParts = [
        `${viLinker} ${lowerFirst(c.vi || arg.vi)}`,
        w.vi || '',
        e.vi || '',
        r.vi || ''
      ].filter(Boolean);

      return {
        en: enParts.join(' '),
        vi: viParts.join(' ')
      };
    }

    const advParagraphsSpeak = chosenAdvantages.map((a, i) => formatArgumentParagraph(a, i, true, true));
    const disParagraphsSpeak = chosenDisadvantages.map((d, i) => formatArgumentParagraph(d, i, false, true));

    const topicLabel = topic.root.title || topic.name;
    const topicViLabel = topic.root.vi || topic.viName || topicLabel;

    const speakingEnBlocks = [
      prof.speakingOpen(topicLabel),
      ...advParagraphsSpeak.map(p => p.en),
      ...disParagraphsSpeak.map(p => p.en),
      prof.speakingClose
    ].filter(Boolean);

    const speakingViBlocks = [
      `Khi bàn về chủ đề ${topicViLabel}, chúng ta có thể nhìn nhận rõ cả lợi ích lẫn thách thức.`,
      ...advParagraphsSpeak.map(p => p.vi),
      ...disParagraphsSpeak.map(p => p.vi),
      `Tóm lại, việc tận dụng mặt tích cực và kiểm soát hạn chế sẽ mang lại kết quả bền vững.`
    ].filter(Boolean);

    const advParagraphsWrite = chosenAdvantages.map((a, i) => formatArgumentParagraph(a, i, true, false));
    const disParagraphsWrite = chosenDisadvantages.map((d, i) => formatArgumentParagraph(d, i, false, false));

    const writingEnParagraphs = [prof.writingIntro(topicLabel)];
    const writingViParagraphs = [`Trong xã hội hiện đại, ${topicViLabel} đang nhận được nhiều sự quan tâm với cả lợi ích rõ rệt và những thách thức cần cân nhắc.`];

    if (advParagraphsWrite.length) {
      writingEnParagraphs.push(advParagraphsWrite.map(p => p.en).join(' '));
      writingViParagraphs.push(advParagraphsWrite.map(p => p.vi).join(' '));
    }
    if (disParagraphsWrite.length) {
      writingEnParagraphs.push(disParagraphsWrite.map(p => p.en).join(' '));
      writingViParagraphs.push(disParagraphsWrite.map(p => p.vi).join(' '));
    }
    writingEnParagraphs.push(prof.writingConclusion(topicLabel));
    writingViParagraphs.push(`Tóm lại, dù ${topicViLabel} tồn tại những hạn chế nhất định nếu thiếu quản lý, những giá trị tích cực mà nó mang lại vẫn rất đáng ghi nhận khi có giải pháp phù hợp.`);

    const writingEn = writingEnParagraphs.join('\n\n');
    const wordCount = writingEn.trim() ? writingEn.trim().split(/\s+/).length : 0;
    const vocabList = Array.from(vocabMap.values());

    return {
      level,
      selectedCount: allChosen.length,
      speaking: {
        title: `Speaking Answer · ${topic.name} (${level})`,
        en: speakingEnBlocks.join('\n\n'),
        vi: speakingViBlocks.join('\n\n'),
        vocabList
      },
      writing: {
        title: `Writing Essay · ${topic.name} (${level})`,
        en: writingEn,
        vi: writingViParagraphs.join('\n\n'),
        wordCount,
        vocabList
      }
    };
  }

  /* ==========================================================================
     Server Status & Node Validation Helpers
     ========================================================================== */
  let serverAiStatus = {
    checked: false,
    available: false,
    provider: null,
    message: 'Server AI provider not configured — using Manual & Built-in CEFR Curriculum Tools.'
  };

  async function checkServerAiStatus() {
    if (typeof fetch !== 'function' || (typeof window !== 'undefined' && window.location.protocol === 'file:')) {
      serverAiStatus = {
        checked: true,
        available: false,
        provider: null,
        message: 'Running locally without AI backend server — Manual & Built-in CEFR Curriculum Tools active.'
      };
      return serverAiStatus;
    }

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 1800);
      const res = await fetch('/api/ai/status', { signal: controller.signal });
      clearTimeout(timeoutId);
      if (res.ok) {
        const data = await res.json();
        serverAiStatus = {
          checked: true,
          available: Boolean(data && data.available),
          provider: data.provider || null,
          message: data.available
            ? `Server AI Connected (${data.provider || 'Configured Provider'})`
            : 'Server running (No server API key set in environment — using Built-in CEFR Curriculum Tools)'
        };
        return serverAiStatus;
      }
    } catch (_) {
      // Static server or offline
    }

    serverAiStatus = {
      checked: true,
      available: false,
      provider: null,
      message: 'No AI backend configured — Manual Creation & Built-in CEFR A1–C2 Curriculum Tools active.'
    };
    return serverAiStatus;
  }

  function validateGeneratedNode(raw) {
    const errors = [];
    if (!raw || typeof raw !== 'object') {
      return { valid: false, errors: ['Generated content must be an object.'] };
    }
    const title = String(raw.title || '').trim();
    const vi = String(raw.vi || '').trim();
    if (!title) errors.push('English word or phrase (title) is required.');
    if (title.length > 260) errors.push('English text is too long (max 260 chars).');
    if (!vi) errors.push('Vietnamese translation (vi) is required.');

    const level = CEFR_LEVELS.includes(raw.level) ? raw.level : 'B2';
    const examples = Array.isArray(raw.examples)
      ? raw.examples
          .filter(ex => ex && String(ex.en || '').trim())
          .map(ex => ({
            en: String(ex.en).trim(),
            vi: String(ex.vi || '').trim()
          }))
      : [];

    return {
      valid: errors.length === 0,
      errors,
      sanitized: {
        title,
        vi,
        ipa: String(raw.ipa || '').trim(),
        pos: String(raw.pos || 'phrase').trim(),
        level,
        tag: ['vocab', 'pro', 'con', 'step', 'structure'].includes(raw.tag) ? raw.tag : 'vocab',
        note: String(raw.note || '').trim(),
        grammar: String(raw.grammar || '').trim(),
        examples,
        synonyms: Array.isArray(raw.synonyms) ? raw.synonyms.map(s => String(s).trim()).filter(Boolean) : [],
        antonyms: Array.isArray(raw.antonyms) ? raw.antonyms.map(s => String(s).trim()).filter(Boolean) : [],
        collocations: Array.isArray(raw.collocations) ? raw.collocations.map(s => String(s).trim()).filter(Boolean) : []
      }
    };
  }

  function flattenTopicStudyNodes(topic) {
    const nodes = [];
    function walk(node, depth) {
      if (!node) return;
      if (depth >= 2) nodes.push(node);
      (node.children || []).forEach(c => walk(c, depth + 1));
    }
    if (topic && topic.root) walk(topic.root, 0);
    return nodes;
  }

  async function generateAssistance(params) {
    const level = CEFR_LEVELS.includes(params.level) ? params.level : 'B2';
    const action = params.action || 'enrich-node';

    if (serverAiStatus.available) {
      const res = await fetch('/api/ai/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          topic: params.topicPrompt || params.topic?.name || '',
          word: params.node?.title || '',
          vi: params.node?.vi || '',
          level
        })
      });
      if (!res.ok) {
        throw new Error('Server AI request failed with status ' + res.status);
      }
      const payload = await res.json();
      if (action === 'generate-topic' && payload && payload.root) {
        const repaired = autoRepairTopicMindMap(payload, { level, topicPrompt: params.topicPrompt });
        const DataMod = getDataModule();
        const validation = DataMod.validateTopicMindMap(repaired);
        return {
          source: 'server-ai',
          provider: serverAiStatus.provider,
          payload: {
            topicName: repaired.name,
            viName: repaired.viName,
            icon: repaired.icon,
            level,
            topic: repaired,
            root: repaired.root,
            nodes: flattenTopicStudyNodes(repaired),
            validation
          }
        };
      }
      return {
        source: 'server-ai',
        provider: serverAiStatus.provider,
        payload
      };
    }

    const node = params.node || {};
    const word = (node.title || params.topicPrompt || 'English Expression').trim();
    const vi = (node.vi || 'Cụm từ tiếng Anh theo ngữ cảnh').trim();

    if (action === 'enrich-node') {
      const levelDescriptors = {
        A1: { note: `Core beginner expression for everyday communication about "${word}".`, link: 'Because / And' },
        A2: { note: `Elementary phrase useful in daily conversations and short messages.`, link: 'For example / So' },
        B1: { note: `Intermediate VSTEP expression for explaining personal experiences and reasons.`, link: 'In addition / As a result' },
        B2: { note: `Upper-intermediate VSTEP expression supporting Claim → Why → Example → Result reasoning.`, link: 'Furthermore / Admittedly / Consequently' },
        C1: { note: `Advanced academic and professional expression for nuanced evaluation.`, link: 'Notwithstanding / Consequently / On balance' },
        C2: { note: `Mastery-level idiomatic and academic formulation for sophisticated discourse.`, link: 'In light of this / Paradoxically' }
      };
      const desc = levelDescriptors[level] || levelDescriptors.B2;

      return {
        source: 'curriculum-engine',
        payload: {
          title: word,
          vi: vi,
          ipa: node.ipa || '/ˈɪŋɡlɪʃ freɪz/',
          pos: node.pos || 'phrase',
          level: level,
          note: node.note || desc.note,
          examples: (node.examples && node.examples.length) ? node.examples : [
            {
              en: `In modern society, ${word.toLowerCase()} plays an important role in improving our daily lives.`,
              vi: `Trong xã hội hiện đại, ${vi.toLowerCase()} đóng vai trò quan trọng trong việc cải thiện cuộc sống hằng ngày.`
            },
            {
              en: `For instance, focusing on ${word.toLowerCase()} allows learners and workers to achieve better long-term results.`,
              vi: `Ví dụ, tập trung vào ${vi.toLowerCase()} giúp người học và người đi làm đạt kết quả lâu dài tốt hơn.`
            }
          ],
          synonyms: (node.synonyms && node.synonyms.length) ? node.synonyms : [`key aspect of ${word.toLowerCase()}`],
          antonyms: (node.antonyms && node.antonyms.length) ? node.antonyms : [],
          collocations: (node.collocations && node.collocations.length) ? node.collocations : [
            `promote ${word.toLowerCase()}`,
            `benefit from ${word.toLowerCase()}`
          ],
          grammar: node.grammar || `CEFR ${level} Grammar Tip: Connect "${word}" using discourse markers (${desc.link}) and ensure subject-verb agreement when using gerund phrases as subjects.`
        }
      };
    }

    if (action === 'generate-topic') {
      const built = buildValidatedTopicMindMap({
        topicPrompt: params.topicPrompt || 'Education',
        level
      });
      const topic = built.topic;
      return {
        source: 'curriculum-engine',
        payload: {
          topicName: topic.name,
          viName: topic.viName,
          icon: topic.icon,
          level: level,
          topic: topic,
          root: topic.root,
          nodes: flattenTopicStudyNodes(topic),
          validation: built.validation
        }
      };
    }

    return {
      source: 'curriculum-engine',
      payload: {}
    };
  }

  const exported = {
    CEFR_LEVELS,
    CEFR_PROFILES,
    TOPIC_BLUEPRINTS,
    CURRICULUM_TEMPLATES: TOPIC_BLUEPRINTS,
    getServerAiStatus: () => serverAiStatus,
    checkServerAiStatus,
    validateGeneratedNode,
    generateArgumentCwerDraft,
    autoRepairTopicMindMap,
    buildValidatedTopicMindMap,
    adaptTopicToCefr,
    generateSpeakingAndWritingAnswers,
    generateAssistance
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = exported;
  }
  global.MMAi = exported;
})(typeof window !== 'undefined' ? window : globalThis);
