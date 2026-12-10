# LG-MVSNet project website

**LG-MVSNet: Local Geometry-Guided Distribution Transport for Multi-View Stereo**

Kaiqiang Xiong, Zhaosheng Wang, Wei Shan, Huachen Gao, Maoqing Yao

AgiBot Genie · Westlake University

Project website: https://genie-universal-algorithm.github.io/LG-MVSNet/

This website includes the paper PDF, method figures, benchmark tables, and 36 interactive RGB point-cloud reconstructions. It supports English and Chinese and uses bundled assets.

The homepage, reconstruction gallery, and 3D tabs render real spatially downsampled point clouds. Cards use about 205,000 points; the larger viewer uses up to 1,500,000 points. Both levels contain at least eight times as many points as the first 3D version. The original paper comparison figures remain available as PDFs.

## 3D controls

- Left drag: unrestricted trackball rotation; dragging near the edge allows roll.
- Shift + left drag or middle drag: pan.
- Wheel or right drag: zoom.
- Double-click a point: recenter.
- R: reset the opening view; F: fit the complete cloud.
- Touch: one finger rotates; two fingers pan and pinch to zoom.
- The larger viewer provides scene navigation, point size, and a PLY download in the original coordinate frame.

Use a current browser with WebGL and `DecompressionStream` support. The viewer works on GitHub Pages and when opening `index.html` locally. It loads only visible scenes and uses one shared WebGL context across all cards.

## GitHub Pages

Keep `index.html`, `.nojekyll`, JavaScript, CSS, `assets/`, `data/`, and `downloads/` at the repository root. In **Settings → Pages**, select **Deploy from a branch**, **main**, **/(root)**, and save.

## Editing

- `index.html`: page structure and search metadata.
- `i18n.js`: English and Chinese text, author names and affiliations.
- `style.css`: layout.
- `data/`: benchmark and gallery data.
- `data/clouds.js`: the 36-scene point-cloud resource index.
- `assets/clouds/`: preview and detail point-cloud payloads.
- `pointcloud-viewer.js`: WebGL rendering, spatial views, and trackball controls.
- `downloads/paper.pdf`: paper PDF.
- `site-config.js`: set `arxivUrl` to the public `https://arxiv.org/abs/...` address when it is assigned. The arXiv button stays hidden until then.

Every interactive cloud includes a small English note: “For responsive interaction, point clouds are downsampled here. Full-resolution reconstructions are more complete.”

Code entries display “Code (Coming soon)” without hyperlinks; the website repository is not used as a code link.

Scan 77 starts with a 2× closer camera and a tighter vertical framing.
