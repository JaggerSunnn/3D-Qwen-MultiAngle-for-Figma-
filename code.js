figma.showUI(__html__, { width: 420, height: 760, themeColors: true });

figma.ui.onmessage = async (msg) => {
  if (msg.type === 'load-image') {
    const selection = figma.currentPage.selection;
    if (selection.length === 0) {
      figma.ui.postMessage({
        type: 'no-selection',
        message: '请先在 Figma 画布中选中一张包含图像的图层。'
      });
      return;
    }

    const node = selection[0];
    try {
      const maxDim = Math.max(node.width, node.height);
      let constraint;
      if (maxDim > 2048) {
        constraint = { type: 'SCALE', value: 1024 / maxDim };
        figma.notify('正在优化图像尺寸...');
      } else {
        constraint = { type: 'SCALE', value: 1 };
      }

      const bytes = await node.exportAsync({ format: 'PNG', constraint });
      const base64 = figma.base64Encode(bytes);

      figma.ui.postMessage({
        type: 'image-data',
        base64: base64,
        width: Math.round(node.width),
        height: Math.round(node.height),
        nodeId: node.id
      });
    } catch (e) {
      figma.ui.postMessage({
        type: 'error',
        message: '无法导出选中图层: ' + (e.message || String(e))
      });
    }
  }

  if (msg.type === 'insert-image') {
    try {
      const bytes = figma.base64Decode(msg.base64);
      const image = figma.createImage(bytes);
      const rect = figma.createRectangle();

      const src = msg.sourceNodeId ? await figma.getNodeByIdAsync(msg.sourceNodeId) : null;
      if (src && 'width' in src) {
        rect.x = src.x + src.width + 20;
        rect.y = src.y;
        rect.resize(src.width, src.height);
      } else {
        rect.resize(512, 512);
      }

      rect.name = 'Multi-Angle Generated';
      rect.fills = [{
        type: 'IMAGE',
        imageHash: image.hash,
        scaleMode: 'FILL'
      }];

      figma.currentPage.appendChild(rect);
      figma.currentPage.selection = [rect];
      figma.viewport.scrollAndZoomIntoView([rect]);

      figma.ui.postMessage({ type: 'insert-success' });
      figma.notify('✓ 新视角图像已插入画布');
    } catch (e) {
      figma.ui.postMessage({
        type: 'error',
        message: '插入图像失败: ' + (e.message || String(e))
      });
    }
  }

  if (msg.type === 'resize') {
    figma.ui.resize(msg.width, msg.height);
  }
};