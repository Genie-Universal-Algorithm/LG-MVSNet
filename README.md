# LG-MVSNet project website

**LG-MVSNet: Local Geometry-Guided Distribution Transport for Multi-View Stereo**

Kaiqiang Xiong, Zhaosheng Wang, Wei Shan, Huachen Gao, Maoqing Yao

AgiBot Genie · Westlake University

Project website: https://genie-universal-algorithm.github.io/LG-MVSNet/

This static website includes the paper PDF, method figures, benchmark tables, and 36 scene reconstructions. It supports English and Chinese and uses bundled assets.

## GitHub Pages

Keep `index.html`, `.nojekyll`, JavaScript, CSS, `assets/`, `data/`, and `downloads/` at the repository root. In **Settings → Pages**, select **Deploy from a branch**, **main**, **/(root)**, and save.

## Editing

- `index.html`: page structure and search metadata.
- `i18n.js`: English and Chinese text, author names and affiliations.
- `style.css`: layout.
- `data/`: benchmark and gallery data.
- `downloads/paper.pdf`: paper PDF.
- `site-config.js`: set `arxivUrl` to the public `https://arxiv.org/abs/...` address when it is assigned. The arXiv button stays hidden until then.
