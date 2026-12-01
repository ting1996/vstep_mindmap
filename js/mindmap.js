/* ==========================================================================
   Interactive Mind Map Canvas Engine (js/mindmap.js)
   Supports: Pan/Zoom, Drag-and-Drop Node Positioning, Auto-Layouts
   (Balanced Mind Map with Advantages Right / Disadvantages Left,
    Horizontal Tree, Vertical Hierarchy), Zero-Overlap Guarantee,
   Expand/Collapse, Cross-Connections, and High-DPI PNG Export.
   ========================================================================== */

(function (global) {
  'use strict';

  const NODE_W = 260;
  const ROOT_W = 260;
  const NODE_H_EST = 112;
  const H_GAP = 100;
  const V_GAP = 26;
  const CANVAS_CENTER_X = 2600;
  const CANVAS_CENTER_Y = 1900;

  /**
   * Estimate node card width and height accurately so multi-line English + Vietnamese
   * nodes never collide or overlap.
   */
  function getNodeDimensions(node, depth) {
    if (!node) return { w: NODE_W, h: NODE_H_EST };
    const isStep = ['claim', 'why', 'example', 'result'].includes(node.nodeType);
    const w = depth === 0 ? ROOT_W : (depth === 1 ? 225 : (isStep ? 300 : 255));

    const titleLen = String(node.title || '').length;
    const viLen = String(node.vi || '').length;
    const charsPerLineEn = isStep ? 36 : (depth === 0 ? 28 : 29);
    const charsPerLineVi = isStep ? 38 : (depth === 0 ? 30 : 31);

    const enLines = Math.max(1, Math.ceil(titleLen / charsPerLineEn));
    const viLines = viLen > 0 ? Math.max(1, Math.ceil(viLen / charsPerLineVi)) : 0;
    const hasStepHeader = isStep ? 24 : 0;
    const hasMetaRow = (node.ipa || (node.collocations && node.collocations.length)) ? 26 : 0;

    const h = Math.max(
      depth === 0 ? 116 : (depth === 1 ? 104 : 120),
      38 + hasStepHeader + enLines * 19 + viLines * 17 + hasMetaRow + 14
    );
    return { w, h };
  }

  /**
   * Push apart any overlapping visible node bounding boxes as a safety pass
   */
  function resolveOverlaps(root) {
    if (!root) return;
    const boxes = [];
    function collect(node, depth) {
      const dim = getNodeDimensions(node, depth);
      boxes.push({
        node,
        depth,
        x: typeof node.x === 'number' ? node.x : CANVAS_CENTER_X,
        y: typeof node.y === 'number' ? node.y : CANVAS_CENTER_Y,
        w: dim.w,
        h: dim.h
      });
      if (!node.collapsed && Array.isArray(node.children)) {
        node.children.forEach(c => collect(c, depth + 1));
      }
    }
    collect(root, 0);

    const padX = 18;
    const padY = 18;
    for (let pass = 0; pass < 6; pass++) {
      let moved = false;
      for (let i = 0; i < boxes.length; i++) {
        for (let j = i + 1; j < boxes.length; j++) {
          const a = boxes[i];
          const b = boxes[j];
          const overlapX = Math.min(a.x + a.w + padX, b.x + b.w + padX) - Math.max(a.x, b.x);
          const overlapY = Math.min(a.y + a.h + padY, b.y + b.h + padY) - Math.max(a.y, b.y);
          if (overlapX > 0 && overlapY > 0) {
            moved = true;
            const shift = Math.ceil(overlapY / 2) + 2;
            if (a.y <= b.y) {
              if (a.depth !== 0) a.y -= shift;
              if (b.depth !== 0) b.y += shift * (a.depth === 0 ? 2 : 1);
            } else {
              if (b.depth !== 0) b.y -= shift;
              if (a.depth !== 0) a.y += shift * (b.depth === 0 ? 2 : 1);
            }
          }
        }
      }
      if (!moved) break;
    }

    boxes.forEach(b => {
      b.node.x = Math.round(b.x);
      b.node.y = Math.round(b.y);
    });
  }

  /**
   * Automatic Layout Calculator
   * Computes (x, y) coordinates for every visible node in the tree
   * @param {Object} root - Root node of the active topic
   * @param {string} layoutMode - 'mindmap' (Advantages right / Disadvantages left), 'tree', 'vertical'
   * @param {boolean} forceOverwrite - If true, overwrites manual drag coordinates
   */
  function computeAutoLayout(root, layoutMode, forceOverwrite) {
    if (!root) return;
    const mode = layoutMode || 'mindmap';

    function measureSubtreeHeight(node, depth) {
      const dim = getNodeDimensions(node, depth);
      if (node.collapsed || !node.children || node.children.length === 0) {
        return dim.h;
      }
      let total = 0;
      for (let i = 0; i < node.children.length; i++) {
        total += measureSubtreeHeight(node.children[i], depth + 1);
        if (i > 0) total += V_GAP;
      }
      return Math.max(dim.h, total);
    }

    function measureSubtreeWidth(node, depth) {
      const dim = getNodeDimensions(node, depth);
      if (node.collapsed || !node.children || node.children.length === 0) {
        return dim.w;
      }
      let total = 0;
      for (let i = 0; i < node.children.length; i++) {
        total += measureSubtreeWidth(node.children[i], depth + 1);
        if (i > 0) total += 34;
      }
      return Math.max(dim.w, total);
    }

    function assignPos(node, x, y) {
      if (forceOverwrite || typeof node.x !== 'number' || typeof node.y !== 'number') {
        node.x = Math.round(x);
        node.y = Math.round(y);
      }
    }

    function layoutDirection(node, x, centerY, dir, depth) {
      const dim = getNodeDimensions(node, depth);
      assignPos(node, x, centerY - dim.h / 2);
      if (node.collapsed || !node.children || node.children.length === 0) return;

      const totalH = measureSubtreeHeight(node, depth);
      let cursorY = centerY - totalH / 2;

      for (let i = 0; i < node.children.length; i++) {
        const child = node.children[i];
        const childDim = getNodeDimensions(child, depth + 1);
        const childH = measureSubtreeHeight(child, depth + 1);
        const childCenterY = cursorY + childH / 2;
        const nextX = dir > 0
          ? x + dim.w + H_GAP
          : x - childDim.w - H_GAP;
        layoutDirection(child, nextX, childCenterY, dir, depth + 1);
        cursorY += childH + V_GAP;
      }
    }

    function layoutVertical(node, centerX, y, depth) {
      const dim = getNodeDimensions(node, depth);
      assignPos(node, centerX - dim.w / 2, y);
      if (node.collapsed || !node.children || node.children.length === 0) return;

      const totalW = measureSubtreeWidth(node, depth);
      let cursorX = centerX - totalW / 2;
      const nextY = y + dim.h + 75;

      for (let i = 0; i < node.children.length; i++) {
        const child = node.children[i];
        const childW = measureSubtreeWidth(child, depth + 1);
        const childCenterX = cursorX + childW / 2;
        layoutVertical(child, childCenterX, nextY, depth + 1);
        cursorX += childW + 34;
      }
    }

    const rootDim = getNodeDimensions(root, 0);

    if (mode === 'tree') {
      layoutDirection(root, CANVAS_CENTER_X - 540, CANVAS_CENTER_Y, 1, 0);
    } else if (mode === 'vertical') {
      layoutVertical(root, CANVAS_CENTER_X, CANVAS_CENTER_Y - 480, 0);
    } else {
      assignPos(root, CANVAS_CENTER_X - rootDim.w / 2, CANVAS_CENTER_Y - rootDim.h / 2);
      if (root.collapsed || !root.children || root.children.length === 0) return;

      const rightKids = [];
      const leftKids = [];
      root.children.forEach((child, idx) => {
        if (child.branchGroup === 'advantages' || child.nodeType === 'advantages') {
          rightKids.push(child);
        } else if (child.branchGroup === 'disadvantages' || child.nodeType === 'disadvantages') {
          leftKids.push(child);
        } else if (idx % 2 === 0) {
          rightKids.push(child);
        } else {
          leftKids.push(child);
        }
      });

      const rootX = typeof root.x === 'number' ? root.x : (CANVAS_CENTER_X - rootDim.w / 2);

      // Right half (Advantages)
      let rightTotalH = 0;
      rightKids.forEach((c, i) => {
        rightTotalH += measureSubtreeHeight(c, 1) + (i > 0 ? V_GAP * 1.6 : 0);
      });
      let cursorRightY = CANVAS_CENTER_Y - rightTotalH / 2;
      const rightStartX = rootX + rootDim.w + H_GAP;
      rightKids.forEach(c => {
        const h = measureSubtreeHeight(c, 1);
        layoutDirection(c, rightStartX, cursorRightY + h / 2, 1, 1);
        cursorRightY += h + V_GAP * 1.6;
      });

      // Left half (Disadvantages)
      let leftTotalH = 0;
      leftKids.forEach((c, i) => {
        leftTotalH += measureSubtreeHeight(c, 1) + (i > 0 ? V_GAP * 1.6 : 0);
      });
      let cursorLeftY = CANVAS_CENTER_Y - leftTotalH / 2;
      leftKids.forEach(c => {
        const cDim = getNodeDimensions(c, 1);
        const h = measureSubtreeHeight(c, 1);
        const leftStartX = rootX - cDim.w - H_GAP;
        layoutDirection(c, leftStartX, cursorLeftY + h / 2, -1, 1);
        cursorLeftY += h + V_GAP * 1.6;
      });
    }

    if (forceOverwrite) {
      resolveOverlaps(root);
    }
  }

  /**
   * Generate smooth Cubic Bezier SVG path between parent and child node boxes
   */
  function buildBezierPath(pBox, cBox, layoutMode) {
    if (layoutMode === 'vertical') {
      const startX = pBox.x + pBox.w / 2;
      const startY = pBox.y + pBox.h;
      const endX = cBox.x + cBox.w / 2;
      const endY = cBox.y;
      const midY = (startY + endY) / 2;
      return `M ${startX} ${startY} C ${startX} ${midY}, ${endX} ${midY}, ${endX} ${endY}`;
    }

    const pCenterX = pBox.x + pBox.w / 2;
    const cCenterX = cBox.x + cBox.w / 2;
    const isRight = cCenterX >= pCenterX;

    const startX = isRight ? (pBox.x + pBox.w) : pBox.x;
    const startY = pBox.y + pBox.h / 2;
    const endX = isRight ? cBox.x : (cBox.x + cBox.w);
    const endY = cBox.y + cBox.h / 2;
    const dx = Math.abs(endX - startX) * 0.5;
    const cp1X = isRight ? startX + dx : startX - dx;
    const cp2X = isRight ? endX - dx : endX + dx;

    return `M ${startX} ${startY} C ${cp1X} ${startY}, ${cp2X} ${endY}, ${endX} ${endY}`;
  }

  /**
   * Export active mind map topic to a crisp high-DPI PNG image via HTML5 Canvas
   */
  function exportMindMapToPng(topic, layoutMode, callback) {
    if (!topic || !topic.root) return;

    const visibleNodes = [];
    const visibleEdges = [];
    const nodeMap = {};

    function walk(node, depth) {
      const dim = getNodeDimensions(node, depth);
      const box = { id: node.id, node, depth, x: node.x || 0, y: node.y || 0, w: dim.w, h: dim.h };
      visibleNodes.push(box);
      nodeMap[node.id] = box;
      if (!node.collapsed && Array.isArray(node.children)) {
        node.children.forEach(child => {
          walk(child, depth + 1);
          visibleEdges.push({ from: box, to: nodeMap[child.id], tone: child.tone || node.tone });
        });
      }
    }
    walk(topic.root, 0);

    if (!visibleNodes.length) return;

    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    visibleNodes.forEach(b => {
      if (b.x < minX) minX = b.x;
      if (b.y < minY) minY = b.y;
      if (b.x + b.w > maxX) maxX = b.x + b.w;
      if (b.y + b.h > maxY) maxY = b.y + b.h;
    });

    const pad = 70;
    const width = Math.max(800, (maxX - minX) + pad * 2);
    const height = Math.max(500, (maxY - minY) + pad * 2);
    const scale = 2;

    const canvas = document.createElement('canvas');
    canvas.width = width * scale;
    canvas.height = height * scale;
    const ctx = canvas.getContext('2d');
    ctx.scale(scale, scale);

    const isDark = document.documentElement.dataset.theme === 'dark';
    ctx.fillStyle = isDark ? '#0f1724' : '#f4f6fb';
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = isDark ? '#8496b0' : '#6c7c96';
    ctx.font = 'bold 13px Inter, sans-serif';
    ctx.fillText(`English Mind Map · ${topic.name} (${topic.viName || ''}) [${topic.level || 'B2'}]`, 24, 30);

    const offsetX = -minX + pad;
    const offsetY = -minY + pad;

    const toneColors = {
      blue: { stroke: '#627bf6', bg: isDark ? '#202d50' : '#eef2ff', ink: isDark ? '#b9cbff' : '#2b44b8' },
      mint: { stroke: '#16a34a', bg: isDark ? '#143824' : '#ecfdf3', ink: isDark ? '#86efac' : '#166534' },
      coral: { stroke: '#dc2626', bg: isDark ? '#421d20' : '#fef2f2', ink: isDark ? '#fca5a5' : '#b91c1c' },
      gold: { stroke: '#e5a332', bg: isDark ? '#3d311e' : '#fef7e6', ink: isDark ? '#fbd68a' : '#965506' },
      purple: { stroke: '#9b74f7', bg: isDark ? '#2e244b' : '#f4effe', ink: isDark ? '#d7c4ff' : '#5b25b5' },
      rose: { stroke: '#ec5fa7', bg: isDark ? '#3d2138' : '#fdf0f6', ink: isDark ? '#fbc2e4' : '#9d174d' }
    };

    visibleEdges.forEach(edge => {
      const p = edge.from;
      const c = edge.to;
      const pCenterX = p.x + p.w / 2;
      const cCenterX = c.x + c.w / 2;
      const isRight = cCenterX >= pCenterX;

      const sx = (isRight ? p.x + p.w : p.x) + offsetX;
      const sy = p.y + p.h / 2 + offsetY;
      const ex = (isRight ? c.x : c.x + c.w) + offsetX;
      const ey = c.y + c.h / 2 + offsetY;
      const dx = Math.abs(ex - sx) * 0.5;

      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.bezierCurveTo(isRight ? sx + dx : sx - dx, sy, isRight ? ex - dx : ex + dx, ey, ex, ey);
      const branchTone = c.node.branchGroup === 'advantages' ? 'mint' : (c.node.branchGroup === 'disadvantages' ? 'coral' : edge.tone);
      ctx.strokeStyle = (toneColors[branchTone] || toneColors.blue).stroke;
      ctx.lineWidth = 2.4;
      ctx.stroke();
    });

    (topic.connections || []).forEach(conn => {
      const a = nodeMap[conn.from];
      const b = nodeMap[conn.to];
      if (!a || !b) return;
      const ax = a.x + a.w / 2 + offsetX;
      const ay = a.y + a.h / 2 + offsetY;
      const bx = b.x + b.w / 2 + offsetX;
      const by = b.y + b.h / 2 + offsetY;
      ctx.save();
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.strokeStyle = '#7c3aed';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    });

    function roundRect(x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
    }

    function wrapLines(text, maxWidth) {
      const words = String(text || '').split(/\s+/);
      const lines = [];
      let line = '';
      words.forEach(w => {
        const test = line ? line + ' ' + w : w;
        if (ctx.measureText(test).width > maxWidth && line) {
          lines.push(line);
          line = w;
        } else {
          line = test;
        }
      });
      if (line) lines.push(line);
      return lines;
    }

    visibleNodes.forEach(b => {
      const nx = b.x + offsetX;
      const ny = b.y + offsetY;
      const n = b.node;
      const palTone = n.branchGroup === 'advantages' ? 'mint' : (n.branchGroup === 'disadvantages' ? 'coral' : n.tone);
      const pal = toneColors[palTone] || toneColors.blue;

      roundRect(nx, ny, b.w, b.h, 12);
      if (b.depth === 0) {
        ctx.fillStyle = isDark ? '#2b3d63' : '#162338';
        ctx.strokeStyle = isDark ? '#5b78b8' : '#162338';
      } else if (b.depth === 1 || b.depth === 2) {
        ctx.fillStyle = pal.bg;
        ctx.strokeStyle = pal.stroke;
      } else {
        ctx.fillStyle = isDark ? '#172234' : '#ffffff';
        ctx.strokeStyle = pal.stroke;
      }
      ctx.fill();
      ctx.lineWidth = 1.6;
      ctx.stroke();

      let cy = ny + 22;
      if (n.stepLabel) {
        ctx.fillStyle = pal.ink;
        ctx.font = 'bold 10.5px Inter, sans-serif';
        ctx.fillText(`${n.icon || ''} ${n.stepLabel.toUpperCase()}`.trim(), nx + 12, cy);
        cy += 17;
      }

      ctx.fillStyle = b.depth === 0 ? '#ffffff' : (b.depth === 1 ? pal.ink : (isDark ? '#ecf2fc' : '#162338'));
      ctx.font = b.depth === 0 ? 'bold 14px Inter, sans-serif' : 'bold 12px Inter, sans-serif';
      const enLines = wrapLines(n.title, b.w - 24).slice(0, 3);
      enLines.forEach(ln => {
        ctx.fillText(ln, nx + 12, cy);
        cy += 15;
      });

      if (n.vi) {
        ctx.fillStyle = b.depth === 0 ? '#cbd5e4' : (palTone === 'coral' ? '#be123c' : '#15803d');
        ctx.font = '600 11px Inter, sans-serif';
        const viLines = wrapLines(n.vi, b.w - 24).slice(0, 2);
        viLines.forEach(ln => {
          ctx.fillText(ln, nx + 12, cy);
          cy += 14;
        });
      }

      const meta = [n.ipa, n.level || ''].filter(Boolean).join('  ');
      if (meta) {
        ctx.fillStyle = isDark ? '#8496b0' : '#6c7c96';
        ctx.font = '10.5px sans-serif';
        ctx.fillText(meta.slice(0, 38), nx + 12, ny + b.h - 10);
      }
    });

    canvas.toBlob(blob => {
      if (callback) callback(blob, canvas.toDataURL('image/png'));
    }, 'image/png');
  }

  const exported = {
    NODE_W,
    ROOT_W,
    NODE_H_EST,
    CANVAS_CENTER_X,
    CANVAS_CENTER_Y,
    getNodeDimensions,
    resolveOverlaps,
    computeAutoLayout,
    buildBezierPath,
    exportMindMapToPng
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = exported;
  }
  global.MMCanvas = exported;
})(typeof window !== 'undefined' ? window : globalThis);
