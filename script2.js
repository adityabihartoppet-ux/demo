// =========================================================================
// SCRIPT 2: ALL 8 PDF TOOLS
// Depends on helpers from script1.js: showToast, readFileAsDataURL,
// getImageDimensions, triggerBlobDownload
// =========================================================================

// =========================================================================
// 1. IMAGE TO PDF MAKER (DRAG-TO-REORDER)
// =========================================================================
(() => {
    const pdfUpload = document.getElementById('pdf-upload');
    const pdfImgGrid = document.getElementById('pdf-img-grid');
    if (!pdfUpload || !pdfImgGrid) return;

    let pdfImageItems = [];
    let draggedImgIdx = null;

    const renderPdfImageGrid = () => {
        pdfImgGrid.innerHTML = '';
        if (pdfImageItems.length === 0) {
            document.getElementById('pdf-options').classList.add('hidden');
            document.getElementById('pdf-file-name-display').innerHTML = '';
            return;
        }
        document.getElementById('pdf-file-name-display').innerHTML =
            `<i class="fa-solid fa-check-circle" style="color:var(--green);"></i> Ready: <b>${pdfImageItems.length}</b> Image(s)`;
        document.getElementById('pdf-options').classList.remove('hidden');

        pdfImageItems.forEach((item, index) => {
            const card = document.createElement('div');
            card.className = 'thumb-card';
            card.draggable = true;
            card.innerHTML = `
                <span class="thumb-badge">P.${index + 1}</span>
                <div class="thumb-img-wrap"><img src="${item.dataUrl}" alt="${item.name}"></div>
                <div class="thumb-label" title="${item.name}">${item.name}</div>
                <div class="thumb-controls">
                    <button type="button" class="mini-btn move-left" ${index === 0 ? 'disabled' : ''}><i class="fa-solid fa-arrow-left"></i></button>
                    <button type="button" class="mini-btn move-right" ${index === pdfImageItems.length - 1 ? 'disabled' : ''}><i class="fa-solid fa-arrow-right"></i></button>
                    <button type="button" class="mini-btn del"><i class="fa-solid fa-trash"></i></button>
                </div>`;

            card.querySelector('.move-left').onclick = () => {
                [pdfImageItems[index - 1], pdfImageItems[index]] = [pdfImageItems[index], pdfImageItems[index - 1]];
                renderPdfImageGrid();
            };
            card.querySelector('.move-right').onclick = () => {
                [pdfImageItems[index + 1], pdfImageItems[index]] = [pdfImageItems[index], pdfImageItems[index + 1]];
                renderPdfImageGrid();
            };
            card.querySelector('.del').onclick = () => {
                pdfImageItems.splice(index, 1);
                renderPdfImageGrid();
            };

            card.ondragstart = () => {
                draggedImgIdx = index;
                card.classList.add('dragging');
            };
            card.ondragend = () => {
                card.classList.remove('dragging');
                document.querySelectorAll('#pdf-img-grid .thumb-card').forEach(c => c.classList.remove('drag-over'));
            };
            card.ondragover = (e) => {
                e.preventDefault();
                if (draggedImgIdx !== index) card.classList.add('drag-over');
            };
            card.ondragleave = () => card.classList.remove('drag-over');
            card.ondrop = (e) => {
                e.preventDefault();
                card.classList.remove('drag-over');
                if (draggedImgIdx !== null && draggedImgIdx !== index) {
                    const [moved] = pdfImageItems.splice(draggedImgIdx, 1);
                    pdfImageItems.splice(index, 0, moved);
                    draggedImgIdx = null;
                    renderPdfImageGrid();
                }
            };
            pdfImgGrid.appendChild(card);
        });
    };

    pdfUpload.addEventListener('change', async () => {
        const files = Array.from(pdfUpload.files).filter(f => f.type.startsWith('image/'));
        for (const f of files) {
            try {
                const dataUrl = await readFileAsDataURL(f);
                const dims = await getImageDimensions(dataUrl);
                pdfImageItems.push({
                    name: f.name,
                    dataUrl,
                    width: dims.width,
                    height: dims.height,
                    mime: f.type === 'image/png' ? 'PNG' : 'JPEG'
                });
            } catch (err) {
                console.error('Failed to read image:', f.name, err);
            }
        }
        pdfUpload.value = '';
        renderPdfImageGrid();
    });

    document.getElementById('pdf-add-more-btn').onclick = () => pdfUpload.click();
    document.getElementById('pdf-clear-all-btn').onclick = () => {
        pdfImageItems = [];
        renderPdfImageGrid();
    };

    document.getElementById('generate-pdf-btn').addEventListener('click', async () => {
        if (!pdfImageItems.length) return;
        const btn = document.getElementById('generate-pdf-btn');
        const status = document.getElementById('pdf-status');
        btn.disabled = true;
        status.classList.remove('hidden');
        status.innerHTML = "<i class='fa-solid fa-spinner fa-spin'></i> Generating PDF...";

        try {
            const { jsPDF } = window.jspdf;
            const pageSize = document.getElementById('pdf-page-size').value;
            const orient = document.getElementById('pdf-orientation').value;
            const margin = parseInt(document.getElementById('pdf-margin').value, 10) || 0;
            let pdf = new jsPDF(orient, 'mm', pageSize === 'fit' ? 'a4' : pageSize);

            for (let i = 0; i < pdfImageItems.length; i++) {
                const it = pdfImageItems[i];
                if (pageSize === 'fit') {
                    const wMm = it.width * 0.264583;
                    const hMm = it.height * 0.264583;
                    const o = wMm > hMm ? 'l' : 'p';
                    if (i === 0) pdf = new jsPDF(o, 'mm', [wMm, hMm]);
                    else pdf.addPage([wMm, hMm], o);
                } else if (i > 0) {
                    pdf.addPage();
                }

                const pw = pdf.internal.pageSize.getWidth();
                const ph = pdf.internal.pageSize.getHeight();
                const uw = pw - margin * 2;
                const uh = ph - margin * 2;
                const r = it.width / it.height;
                const pr = uw / uh;
                let fw = uw;
                let fh = uh;
                if (r > pr) fh = uw / r;
                else fw = uh * r;

                pdf.addImage(it.dataUrl, it.mime, margin + (uw - fw) / 2, margin + (uh - fh) / 2, fw, fh);
            }

            const name = (document.getElementById('pdf-out-name').value.trim() || 'Generated_Images').replace(/\.pdf$/i, '') + '.pdf';
            pdf.save(name);
            status.innerHTML = `<i class='fa-solid fa-circle-check' style='color:var(--green);'></i> Downloaded ${name}!`;
            showToast('PDF downloaded!');
        } catch (err) {
            console.error(err);
            status.innerHTML = '❌ Error generating PDF.';
        } finally {
            btn.disabled = false;
        }
    });
})();


// =========================================================================
// 2. PDF MERGER & PAGE MANAGER (LOSSLESS)
// =========================================================================
(() => {
    const mergerUpload = document.getElementById('merger-upload');
    if (!mergerUpload) return;

    let mergerSourcePdfs = {};
    let mergerPages = [];
    let draggedMergerIdx = null;

    const renderMergerGrid = () => {
        const grid = document.getElementById('merger-pages-grid');
        grid.innerHTML = '';
        document.getElementById('merger-page-count').textContent = mergerPages.length;

        if (!mergerPages.length) {
            document.getElementById('merger-workspace').classList.add('hidden');
            document.getElementById('merger-file-name-display').innerHTML = '';
            return;
        }
        document.getElementById('merger-workspace').classList.remove('hidden');

        mergerPages.forEach((p, idx) => {
            const card = document.createElement('div');
            card.className = 'thumb-card';
            card.draggable = true;
            card.innerHTML = `
                <span class="thumb-badge">#${idx + 1}</span>
                <div class="thumb-img-wrap"><img src="${p.thumbUrl}" style="transform:rotate(${p.rotation}deg);" alt="Page ${idx + 1}"></div>
                <div class="thumb-label">${p.pdfName} (P.${p.pageIndex + 1})</div>
                <div class="thumb-controls">
                    <button type="button" class="mini-btn move-left" ${idx === 0 ? 'disabled' : ''}><i class="fa-solid fa-arrow-left"></i></button>
                    <button type="button" class="mini-btn move-right" ${idx === mergerPages.length - 1 ? 'disabled' : ''}><i class="fa-solid fa-arrow-right"></i></button>
                    <button type="button" class="mini-btn rot" title="Rotate 90°"><i class="fa-solid fa-rotate-right"></i></button>
                    <button type="button" class="mini-btn del" title="Delete Page"><i class="fa-solid fa-trash"></i></button>
                </div>`;

            card.querySelector('.move-left').onclick = () => {
                [mergerPages[idx - 1], mergerPages[idx]] = [mergerPages[idx], mergerPages[idx - 1]];
                renderMergerGrid();
            };
            card.querySelector('.move-right').onclick = () => {
                [mergerPages[idx + 1], mergerPages[idx]] = [mergerPages[idx], mergerPages[idx + 1]];
                renderMergerGrid();
            };
            card.querySelector('.rot').onclick = () => {
                p.rotation = (p.rotation + 90) % 360;
                renderMergerGrid();
            };
            card.querySelector('.del').onclick = () => {
                mergerPages.splice(idx, 1);
                renderMergerGrid();
            };

            card.ondragstart = () => {
                draggedMergerIdx = idx;
                card.classList.add('dragging');
            };
            card.ondragend = () => {
                card.classList.remove('dragging');
                document.querySelectorAll('#merger-pages-grid .thumb-card').forEach(c => c.classList.remove('drag-over'));
            };
            card.ondragover = (e) => {
                e.preventDefault();
                if (draggedMergerIdx !== idx) card.classList.add('drag-over');
            };
            card.ondragleave = () => card.classList.remove('drag-over');
            card.ondrop = (e) => {
                e.preventDefault();
                card.classList.remove('drag-over');
                if (draggedMergerIdx !== null && draggedMergerIdx !== idx) {
                    const [moved] = mergerPages.splice(draggedMergerIdx, 1);
                    mergerPages.splice(idx, 0, moved);
                    draggedMergerIdx = null;
                    renderMergerGrid();
                }
            };
            grid.appendChild(card);
        });
    };

    mergerUpload.addEventListener('change', async () => {
        const files = Array.from(mergerUpload.files).filter(f => f.name.toLowerCase().endsWith('.pdf'));
        const loadSt = document.getElementById('merger-load-status');
        if (!files.length) return;

        loadSt.classList.remove('hidden');
        try {
            for (const f of files) {
                loadSt.innerHTML = `<i class='fa-solid fa-spinner fa-spin'></i> Loading ${f.name}...`;
                const bytes = new Uint8Array(await f.arrayBuffer());
                const pdfId = 'p_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
                mergerSourcePdfs[pdfId] = { name: f.name, bytes };

                const pdfDoc = await pdfjsLib.getDocument({ data: bytes.slice() }).promise;
                for (let i = 1; i <= pdfDoc.numPages; i++) {
                    const page = await pdfDoc.getPage(i);
                    const vp = page.getViewport({ scale: 0.4 });
                    const c = document.createElement('canvas');
                    c.width = vp.width;
                    c.height = vp.height;
                    const ctx = c.getContext('2d');
                    ctx.fillStyle = '#fff';
                    ctx.fillRect(0, 0, c.width, c.height);
                    await page.render({ canvasContext: ctx, viewport: vp }).promise;

                    mergerPages.push({
                        pdfId,
                        pdfName: f.name.replace(/\.pdf$/i, ''),
                        pageIndex: i - 1,
                        rotation: 0,
                        thumbUrl: c.toDataURL('image/jpeg', 0.7)
                    });
                }
            }
            loadSt.classList.add('hidden');
            renderMergerGrid();
            showToast('PDFs loaded!');
        } catch (err) {
            console.error(err);
            loadSt.innerHTML = '❌ Error reading PDF. Make sure it is not password-protected.';
        } finally {
            mergerUpload.value = '';
        }
    });

    document.getElementById('merger-add-more-btn').onclick = () => mergerUpload.click();
    document.getElementById('merger-clear-btn').onclick = () => {
        mergerSourcePdfs = {};
        mergerPages = [];
        document.getElementById('merger-result').classList.add('hidden');
        renderMergerGrid();
    };

    document.getElementById('merge-save-btn').addEventListener('click', async () => {
        if (!mergerPages.length) return;
        const btn = document.getElementById('merge-save-btn');
        const st = document.getElementById('merger-status');
        btn.disabled = true;
        st.classList.remove('hidden');
        st.innerHTML = "<i class='fa-solid fa-spinner fa-spin'></i> Merging PDF pages...";

        try {
            const { PDFDocument, degrees } = window.PDFLib;
            const outDoc = await PDFDocument.create();
            const cache = {};

            for (const it of mergerPages) {
                if (!cache[it.pdfId]) {
                    cache[it.pdfId] = await PDFDocument.load(mergerSourcePdfs[it.pdfId].bytes, { ignoreEncryption: true });
                }
                const [cp] = await outDoc.copyPages(cache[it.pdfId], [it.pageIndex]);
                if (it.rotation) {
                    cp.setRotation(degrees(((cp.getRotation().angle || 0) + it.rotation) % 360));
                }
                outDoc.addPage(cp);
            }

            const blob = new Blob([await outDoc.save()], { type: 'application/pdf' });
            const outName = (document.getElementById('merger-out-name').value.trim() || 'Merged_Document').replace(/\.pdf$/i, '') + '.pdf';
            const dl = document.getElementById('download-merged-pdf');
            dl.href = URL.createObjectURL(blob);
            dl.download = outName;
            dl.click();

            document.getElementById('merger-result').classList.remove('hidden');
            st.innerHTML = `<i class='fa-solid fa-circle-check' style='color:var(--green);'></i> Merged ${mergerPages.length} pages!`;
            showToast('Merged PDF downloaded!');
        } catch (err) {
            console.error(err);
            st.innerHTML = '❌ Merge failed.';
        } finally {
            btn.disabled = false;
        }
    });
})();


// =========================================================================
// 3. PDF SPLITTER & PAGE EXTRACTOR
// =========================================================================
(() => {
    const splitterUpload = document.getElementById('splitter-upload');
    if (!splitterUpload) return;

    let splitPdfBytes = null;
    let splitTotalPages = 0;

    splitterUpload.addEventListener('change', async (e) => {
        const f = e.target.files[0];
        if (!f) return;
        try {
            splitPdfBytes = new Uint8Array(await f.arrayBuffer());
            const doc = await window.PDFLib.PDFDocument.load(splitPdfBytes, { ignoreEncryption: true });
            splitTotalPages = doc.getPageCount();
            document.getElementById('splitter-file-info').innerHTML =
                `<i class="fa-solid fa-file-pdf" style="color:var(--pink);"></i> ${f.name} (${splitTotalPages} pages)`;
            document.getElementById('splitter-total-pages').textContent = splitTotalPages;
            document.getElementById('splitter-range').value = splitTotalPages > 1 ? `1-${Math.min(3, splitTotalPages)}` : '1';
            document.getElementById('splitter-out-name').value = f.name.replace(/\.pdf$/i, '') + '_split';
            document.getElementById('splitter-workspace').classList.remove('hidden');
            document.getElementById('splitter-status').classList.add('hidden');
        } catch (err) {
            console.error(err);
            showToast('Could not read PDF.');
        }
    });

    const parsePageRange = (str, max) => {
        const result = [];
        str.split(',').forEach(part => {
            part = part.trim();
            if (!part) return;
            if (part.includes('-')) {
                const [a, b] = part.split('-').map(n => parseInt(n.trim(), 10));
                if (!isNaN(a) && !isNaN(b)) {
                    const step = a <= b ? 1 : -1;
                    for (let i = a; step > 0 ? i <= b : i >= b; i += step) {
                        if (i >= 1 && i <= max) result.push(i - 1);
                    }
                }
            } else {
                const n = parseInt(part, 10);
                if (!isNaN(n) && n >= 1 && n <= max) result.push(n - 1);
            }
        });
        return result;
    };

    document.getElementById('split-pdf-btn').addEventListener('click', async () => {
        if (!splitPdfBytes) return;
        const indices = parsePageRange(document.getElementById('splitter-range').value, splitTotalPages);
        const st = document.getElementById('splitter-status');
        if (!indices.length) {
            showToast(`Enter valid pages between 1 and ${splitTotalPages}.`);
            return;
        }
        st.classList.remove('hidden');
        st.innerHTML = "<i class='fa-solid fa-spinner fa-spin'></i> Extracting pages...";
        try {
            const { PDFDocument } = window.PDFLib;
            const src = await PDFDocument.load(splitPdfBytes, { ignoreEncryption: true });
            const out = await PDFDocument.create();
            const pages = await out.copyPages(src, indices);
            pages.forEach(p => out.addPage(p));

            const blob = new Blob([await out.save()], { type: 'application/pdf' });
            const name = (document.getElementById('splitter-out-name').value.trim() || 'Extracted_Pages').replace(/\.pdf$/i, '') + '.pdf';
            triggerBlobDownload(blob, name);
            st.innerHTML = `<i class='fa-solid fa-circle-check' style='color:var(--green);'></i> Extracted ${indices.length} page(s) to ${name}!`;
            showToast('Split PDF downloaded!');
        } catch (err) {
            console.error(err);
            st.innerHTML = '❌ Failed to extract pages.';
        }
    });
})();


// =========================================================================
// 4. PDF WATERMARK & PAGE NUMBERS
// =========================================================================
(() => {
    const wmUpload = document.getElementById('wm-upload');
    if (!wmUpload) return;

    let wmPdfBytes = null;
    let wmFileName = 'Document';

    document.getElementById('wm-size').oninput = (e) => {
        document.getElementById('wm-size-val').textContent = e.target.value;
    };
    document.getElementById('wm-opacity').oninput = (e) => {
        document.getElementById('wm-opacity-val').textContent = e.target.value;
    };

    wmUpload.addEventListener('change', async (e) => {
        const f = e.target.files[0];
        if (!f) return;
        wmPdfBytes = new Uint8Array(await f.arrayBuffer());
        wmFileName = f.name.replace(/\.pdf$/i, '');
        document.getElementById('wm-file-info').innerHTML =
            `<i class="fa-solid fa-file-pdf" style="color:var(--amber);"></i> ${f.name}`;
        document.getElementById('wm-workspace').classList.remove('hidden');
        document.getElementById('wm-status').classList.add('hidden');
    });

    document.getElementById('apply-wm-btn').addEventListener('click', async () => {
        if (!wmPdfBytes) return;
        const st = document.getElementById('wm-status');
        st.classList.remove('hidden');
        st.innerHTML = "<i class='fa-solid fa-spinner fa-spin'></i> Applying watermark & page numbers...";

        try {
            const { PDFDocument, rgb, degrees, StandardFonts } = window.PDFLib;
            const doc = await PDFDocument.load(wmPdfBytes, { ignoreEncryption: true });
            const font = await doc.embedFont(StandardFonts.HelveticaBold);
            const pages = doc.getPages();

            const wmText = document.getElementById('wm-text').value.trim();
            const wmSize = parseInt(document.getElementById('wm-size').value, 10);
            const wmOp = parseInt(document.getElementById('wm-opacity').value, 10) / 100;
            const cKey = document.getElementById('wm-color').value;
            const color = cKey === 'red'
                ? rgb(0.85, 0.15, 0.15)
                : cKey === 'blue'
                    ? rgb(0.15, 0.35, 0.85)
                    : rgb(0.45, 0.45, 0.45);
            const addNum = document.getElementById('wm-add-pagenum').checked;

            pages.forEach((page, i) => {
                const { width, height } = page.getSize();
                if (wmText) {
                    const tw = font.widthOfTextAtSize(wmText, wmSize);
                    page.drawText(wmText, {
                        x: width / 2 - tw / 2.6,
                        y: height / 2 - wmSize / 2,
                        size: wmSize,
                        font,
                        color,
                        opacity: wmOp,
                        rotate: degrees(35)
                    });
                }
                if (addNum) {
                    const label = `Page ${i + 1} of ${pages.length}`;
                    const lw = font.widthOfTextAtSize(label, 11);
                    page.drawText(label, {
                        x: (width - lw) / 2,
                        y: 18,
                        size: 11,
                        font,
                        color: rgb(0.3, 0.3, 0.3)
                    });
                }
            });

            const blob = new Blob([await doc.save()], { type: 'application/pdf' });
            triggerBlobDownload(blob, `${wmFileName}_watermarked.pdf`);
            st.innerHTML = "<i class='fa-solid fa-circle-check' style='color:var(--green);'></i> Done! Watermarked PDF downloaded.";
            showToast('Watermarked PDF downloaded!');
        } catch (err) {
            console.error(err);
            st.innerHTML = '❌ Error adding watermark.';
        }
    });
})();


// =========================================================================
// 5. PDF TO IMAGE CONVERTER (HD JPG / PNG + BULK ZIP)
// =========================================================================
(() => {
    const pdf2ImgUpload = document.getElementById('pdf2img-upload');
    if (!pdf2ImgUpload) return;

    let pdf2ImgFile = null;
    let extractedPages = [];

    pdf2ImgUpload.addEventListener('change', (e) => {
        const f = e.target.files[0];
        if (!f) return;
        pdf2ImgFile = f;
        document.getElementById('pdf2img-file-name-display').innerHTML =
            `<i class="fa-solid fa-file-pdf" style="color:var(--teal);"></i> ${f.name}`;
        document.getElementById('pdf2img-options').classList.remove('hidden');
        document.getElementById('pdf2img-result').classList.add('hidden');
    });

    document.getElementById('convert-pdf2img-btn').addEventListener('click', async () => {
        if (!pdf2ImgFile) return;
        const btn = document.getElementById('convert-pdf2img-btn');
        const st = document.getElementById('pdf2img-status');
        const grid = document.getElementById('pdf2img-grid');
        const fmt = document.getElementById('pdf2img-format').value;
        const ext = fmt === 'image/png' ? 'png' : 'jpg';
        const scale = parseFloat(document.getElementById('pdf2img-scale').value);
        const base = pdf2ImgFile.name.replace(/\.pdf$/i, '');

        btn.disabled = true;
        grid.innerHTML = '';
        extractedPages = [];
        st.classList.remove('hidden');
        st.innerHTML = "<i class='fa-solid fa-spinner fa-spin'></i> Converting...";

        try {
            const pdf = await pdfjsLib.getDocument(new Uint8Array(await pdf2ImgFile.arrayBuffer())).promise;
            for (let i = 1; i <= pdf.numPages; i++) {
                st.innerHTML = `<i class='fa-solid fa-spinner fa-spin'></i> Page ${i} of ${pdf.numPages}...`;
                const page = await pdf.getPage(i);
                const vp = page.getViewport({ scale });
                const c = document.createElement('canvas');
                c.width = vp.width;
                c.height = vp.height;
                const ctx = c.getContext('2d');
                if (fmt === 'image/jpeg') {
                    ctx.fillStyle = '#fff';
                    ctx.fillRect(0, 0, c.width, c.height);
                }
                await page.render({ canvasContext: ctx, viewport: vp }).promise;

                const dataUrl = c.toDataURL(fmt, 0.92);
                const fileName = `${base}_page_${i}.${ext}`;
                extractedPages.push({ fileName, dataUrl });

                const card = document.createElement('div');
                card.className = 'page-card';
                card.innerHTML = `<img src="${dataUrl}" alt="Page ${i}"><span>Page ${i}</span><a href="${dataUrl}" download="${fileName}" class="btn-link btn-teal"><i class="fa-solid fa-download"></i> Save</a>`;
                grid.appendChild(card);
            }
            st.innerHTML = `<i class='fa-solid fa-circle-check' style='color:var(--green);'></i> Converted ${pdf.numPages} page(s)!`;
            document.getElementById('pdf2img-result').classList.remove('hidden');
        } catch (err) {
            console.error(err);
            st.innerHTML = '❌ Error reading PDF.';
        } finally {
            btn.disabled = false;
        }
    });

    document.getElementById('download-all-zip-btn').addEventListener('click', async () => {
        if (!extractedPages.length) return;
        const zip = new JSZip();
        extractedPages.forEach(p => zip.file(p.fileName, p.dataUrl.split(',')[1], { base64: true }));
        const blob = await zip.generateAsync({ type: 'blob' });
        triggerBlobDownload(blob, `${pdf2ImgFile.name.replace(/\.pdf$/i, '')}_images.zip`);
        showToast('ZIP downloaded!');
    });
})();


// =========================================================================
// 6. PDF COMPRESSOR / RESIZER
// =========================================================================
(() => {
    const compressUpload = document.getElementById('pdf-compress-upload');
    if (!compressUpload) return;

    let originalPdfFile = null;

    compressUpload.addEventListener('change', (e) => {
        const f = e.target.files[0];
        if (!f) return;
        originalPdfFile = f;
        document.getElementById('compress-file-name-display').innerHTML =
            `<i class="fa-solid fa-file-pdf" style="color:var(--orange);"></i> ${f.name} (${(f.size / 1048576).toFixed(2)} MB)`;
        document.getElementById('compress-options').classList.remove('hidden');
        document.getElementById('compress-result').classList.add('hidden');
    });

    document.getElementById('compress-pdf-btn').addEventListener('click', async () => {
        if (!originalPdfFile) return;
        const btn = document.getElementById('compress-pdf-btn');
        const st = document.getElementById('compress-status');
        const lvl = document.getElementById('compression-level').value;
        const scale = lvl === 'high' ? 1.0 : lvl === 'low' ? 2.0 : 1.5;
        const quality = lvl === 'high' ? 0.5 : lvl === 'low' ? 0.85 : 0.7;

        btn.disabled = true;
        st.classList.remove('hidden');
        st.innerHTML = "<i class='fa-solid fa-spinner fa-spin'></i> Compressing...";

        try {
            const pdf = await pdfjsLib.getDocument(new Uint8Array(await originalPdfFile.arrayBuffer())).promise;
            const { jsPDF } = window.jspdf;
            let outPdf;

            for (let i = 1; i <= pdf.numPages; i++) {
                st.innerHTML = `<i class='fa-solid fa-spinner fa-spin'></i> Page ${i} of ${pdf.numPages}...`;
                const page = await pdf.getPage(i);
                const vp0 = page.getViewport({ scale: 1.0 });
                const wMm = vp0.width * 0.352777;
                const hMm = vp0.height * 0.352777;
                const o = wMm > hMm ? 'l' : 'p';

                if (i === 1) outPdf = new jsPDF(o, 'mm', [wMm, hMm]);
                else outPdf.addPage([wMm, hMm], o);

                const vp = page.getViewport({ scale });
                const c = document.createElement('canvas');
                c.width = vp.width;
                c.height = vp.height;
                const ctx = c.getContext('2d');
                ctx.fillStyle = '#fff';
                ctx.fillRect(0, 0, c.width, c.height);
                await page.render({ canvasContext: ctx, viewport: vp }).promise;
                outPdf.addImage(c.toDataURL('image/jpeg', quality), 'JPEG', 0, 0, wMm, hMm);
            }

            const blob = outPdf.output('blob');
            const dl = document.getElementById('download-compressed-pdf');
            dl.href = URL.createObjectURL(blob);
            dl.download = originalPdfFile.name.replace(/\.pdf$/i, '') + '_compressed.pdf';

            const saved = Math.round((1 - blob.size / originalPdfFile.size) * 100);
            document.getElementById('compress-info').innerHTML =
                `Original: <b>${(originalPdfFile.size / 1048576).toFixed(2)} MB</b> → New: <b>${(blob.size / 1048576).toFixed(2)} MB</b> (${saved > 0 ? `Saved ${saved}%` : 'Try High level'})`;
            st.classList.add('hidden');
            document.getElementById('compress-result').classList.remove('hidden');
        } catch (err) {
            console.error(err);
            st.innerHTML = '❌ Error compressing PDF.';
        } finally {
            btn.disabled = false;
        }
    });
})();


// =========================================================================
// 7. SIGN PDF DIRECTLY (DRAW OR UPLOAD + DRAG TO PLACE)
// =========================================================================
(() => {
    const signPdfUpload = document.getElementById('sign-pdf-upload');
    const miniSigCanvas = document.getElementById('mini-sig-canvas');
    if (!signPdfUpload || !miniSigCanvas) return;

    let signPdfBytes = null;
    let signPdfJsDoc = null;
    let signCurPage = 1;
    let signTotalPages = 1;
    let signFileName = 'Signed_Document';
    let signOverlayDataUrl = '';

    const miniSigCtx = miniSigCanvas.getContext('2d');
    let miniDrawing = false;
    let miniHasInk = false;

    const initMiniSigCanvas = () => {
        const w = miniSigCanvas.parentElement.getBoundingClientRect().width;
        if (w > 0 && miniSigCanvas.width !== Math.round(w)) {
            miniSigCanvas.width = Math.round(w);
            miniSigCanvas.height = 130;
        }
    };
    // Expose globally so script1.js can initialize canvas when tool opens
    window.initMiniSigCanvas = initMiniSigCanvas;

    const getMiniPos = (e) => {
        const r = miniSigCanvas.getBoundingClientRect();
        const pt = e.touches ? e.touches[0] : e;
        return { x: pt.clientX - r.left, y: pt.clientY - r.top };
    };

    const startMiniDraw = (e) => {
        if (e.touches) e.preventDefault();
        miniDrawing = true;
        miniHasInk = true;
        const p = getMiniPos(e);
        miniSigCtx.strokeStyle = document.getElementById('mini-sig-color').value;
        miniSigCtx.lineWidth = 3;
        miniSigCtx.lineCap = 'round';
        miniSigCtx.lineJoin = 'round';
        miniSigCtx.beginPath();
        miniSigCtx.moveTo(p.x, p.y);
    };

    const moveMiniDraw = (e) => {
        if (!miniDrawing) return;
        if (e.touches) e.preventDefault();
        const p = getMiniPos(e);
        miniSigCtx.lineTo(p.x, p.y);
        miniSigCtx.stroke();
    };

    miniSigCanvas.addEventListener('mousedown', startMiniDraw);
    miniSigCanvas.addEventListener('mousemove', moveMiniDraw);
    window.addEventListener('mouseup', () => { miniDrawing = false; });
    miniSigCanvas.addEventListener('touchstart', startMiniDraw, { passive: false });
    miniSigCanvas.addEventListener('touchmove', moveMiniDraw, { passive: false });
    miniSigCanvas.addEventListener('touchend', () => { miniDrawing = false; });

    document.getElementById('mini-sig-clear').onclick = () => {
        miniSigCtx.clearRect(0, 0, miniSigCanvas.width, miniSigCanvas.height);
        miniHasInk = false;
    };

    const placeSigOverlay = (dataUrl) => {
        signOverlayDataUrl = dataUrl;
        document.getElementById('sig-overlay-img').src = dataUrl;
        document.getElementById('sig-overlay-box').classList.remove('hidden');
        showToast('Signature placed! Drag it to adjust position.');
    };

    document.getElementById('mini-sig-apply').onclick = () => {
        if (!miniHasInk) return showToast('Draw your signature first.');
        placeSigOverlay(miniSigCanvas.toDataURL('image/png'));
    };

    document.getElementById('sign-upload-img-btn').onclick = () => document.getElementById('sign-img-upload').click();
    document.getElementById('sign-img-upload').addEventListener('change', async (e) => {
        const f = e.target.files[0];
        if (!f) return;
        placeSigOverlay(await readFileAsDataURL(f));
    });

    const renderSignPdfPage = async (num) => {
        const page = await signPdfJsDoc.getPage(num);
        const vp = page.getViewport({ scale: 1.15 });
        const canvas = document.getElementById('sign-pdf-canvas');
        canvas.width = vp.width;
        canvas.height = vp.height;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvasContext: ctx, viewport: vp }).promise;
        document.getElementById('sign-page-indicator').textContent = `${num} / ${signTotalPages}`;
    };

    signPdfUpload.addEventListener('change', async (e) => {
        const f = e.target.files[0];
        if (!f) return;
        try {
            signPdfBytes = new Uint8Array(await f.arrayBuffer());
            signFileName = f.name.replace(/\.pdf$/i, '');
            signPdfJsDoc = await pdfjsLib.getDocument({ data: signPdfBytes.slice() }).promise;
            signTotalPages = signPdfJsDoc.numPages;
            signCurPage = 1;
            document.getElementById('sign-pdf-info').innerHTML =
                `<i class="fa-solid fa-file-pdf" style="color:var(--blue);"></i> ${f.name} (${signTotalPages} pages)`;
            document.getElementById('sign-pdf-workspace').classList.remove('hidden');
            setTimeout(initMiniSigCanvas, 50);
            await renderSignPdfPage(1);
        } catch (err) {
            console.error(err);
            showToast('Could not open PDF.');
        }
    });

    document.getElementById('sign-prev-page').onclick = () => {
        if (signCurPage > 1) renderSignPdfPage(--signCurPage);
    };
    document.getElementById('sign-next-page').onclick = () => {
        if (signCurPage < signTotalPages) renderSignPdfPage(++signCurPage);
    };

    // Drag signature overlay across PDF page preview
    const sigBox = document.getElementById('sig-overlay-box');
    const signStage = document.getElementById('pdf-sign-stage');
    let draggingSig = false;
    let dragOffX = 0;
    let dragOffY = 0;

    const startDragSig = (e) => {
        draggingSig = true;
        const pt = e.touches ? e.touches[0] : e;
        const br = sigBox.getBoundingClientRect();
        dragOffX = pt.clientX - br.left;
        dragOffY = pt.clientY - br.top;
        if (e.touches) e.preventDefault();
    };

    const moveDragSig = (e) => {
        if (!draggingSig) return;
        if (e.touches) e.preventDefault();
        const pt = e.touches ? e.touches[0] : e;
        const sr = signStage.getBoundingClientRect();
        let leftPct = ((pt.clientX - sr.left - dragOffX) / sr.width) * 100;
        let topPct = ((pt.clientY - sr.top - dragOffY) / sr.height) * 100;
        leftPct = Math.max(0, Math.min(95, leftPct));
        topPct = Math.max(0, Math.min(95, topPct));
        sigBox.style.left = leftPct + '%';
        sigBox.style.top = topPct + '%';
    };

    sigBox.addEventListener('mousedown', startDragSig);
    window.addEventListener('mousemove', moveDragSig);
    window.addEventListener('mouseup', () => { draggingSig = false; });
    sigBox.addEventListener('touchstart', startDragSig, { passive: false });
    window.addEventListener('touchmove', moveDragSig, { passive: false });
    window.addEventListener('touchend', () => { draggingSig = false; });

    document.getElementById('sig-scale-slider').oninput = (e) => {
        document.getElementById('sig-scale-val').textContent = e.target.value;
        sigBox.style.width = e.target.value + '%';
    };

    document.getElementById('sign-add-date').onchange = (e) => {
        const dEl = document.getElementById('sig-overlay-date');
        dEl.textContent = new Date().toLocaleDateString('en-GB');
        dEl.classList.toggle('hidden', !e.target.checked);
    };

    document.getElementById('save-signed-pdf-btn').addEventListener('click', async () => {
        if (!signPdfBytes || !signOverlayDataUrl) {
            return showToast('Upload PDF and place your signature first.');
        }
        const st = document.getElementById('sign-pdf-status');
        st.classList.remove('hidden');
        st.innerHTML = "<i class='fa-solid fa-spinner fa-spin'></i> Embedding signature...";

        try {
            const { PDFDocument, StandardFonts, rgb } = window.PDFLib;
            const doc = await PDFDocument.load(signPdfBytes, { ignoreEncryption: true });
            const page = doc.getPage(signCurPage - 1);
            const { width, height } = page.getSize();

            // Convert signature dataUrl to clean PNG via canvas
            const img = new Image();
            await new Promise(r => { img.onload = r; img.src = signOverlayDataUrl; });
            const tmpC = document.createElement('canvas');
            tmpC.width = img.width;
            tmpC.height = img.height;
            tmpC.getContext('2d').drawImage(img, 0, 0);
            const pngBytes = await fetch(tmpC.toDataURL('image/png')).then(r => r.arrayBuffer());
            const embedded = await doc.embedPng(pngBytes);

            const leftPct = parseFloat(sigBox.style.left) / 100;
            const topPct = parseFloat(sigBox.style.top) / 100;
            const widthPct = parseFloat(sigBox.style.width) / 100;

            const drawW = width * widthPct;
            const drawH = (img.height / img.width) * drawW;
            const drawX = width * leftPct;
            const drawY = height - (height * topPct) - drawH;

            page.drawImage(embedded, { x: drawX, y: drawY, width: drawW, height: drawH });

            if (document.getElementById('sign-add-date').checked) {
                const font = await doc.embedFont(StandardFonts.HelveticaBold);
                const dStr = 'Date: ' + new Date().toLocaleDateString('en-GB');
                page.drawText(dStr, { x: drawX, y: Math.max(8, drawY - 12), size: 10, font, color: rgb(0.1, 0.1, 0.1) });
            }

            const blob = new Blob([await doc.save()], { type: 'application/pdf' });
            triggerBlobDownload(blob, `${signFileName}_signed.pdf`);
            st.innerHTML = "<i class='fa-solid fa-circle-check' style='color:var(--green);'></i> Signed PDF downloaded!";
            showToast('Signed PDF saved!');
        } catch (err) {
            console.error(err);
            st.innerHTML = '❌ Error saving signed PDF.';
        }
    });
})();


// =========================================================================
// 8. PDF TO EDITABLE TEXT / WORD (.DOC)
// =========================================================================
(() => {
    const pdf2TxtUpload = document.getElementById('pdf2txt-upload');
    if (!pdf2TxtUpload) return;

    let pdf2TxtFile = null;

    pdf2TxtUpload.addEventListener('change', (e) => {
        pdf2TxtFile = e.target.files[0];
        if (!pdf2TxtFile) return;
        document.getElementById('pdf2txt-info').innerHTML =
            `<i class="fa-solid fa-file-pdf" style="color:var(--green);"></i> ${pdf2TxtFile.name}`;
        document.getElementById('pdf2txt-workspace').classList.remove('hidden');
        document.getElementById('pdf2txt-result').classList.add('hidden');
    });

    document.getElementById('pdf2txt-extract-btn').addEventListener('click', async () => {
        if (!pdf2TxtFile) return;
        const st = document.getElementById('pdf2txt-status');
        st.classList.remove('hidden');
        st.innerHTML = "<i class='fa-solid fa-spinner fa-spin'></i> Extracting text...";

        try {
            const pdf = await pdfjsLib.getDocument(new Uint8Array(await pdf2TxtFile.arrayBuffer())).promise;
            let fullText = '';
            for (let i = 1; i <= pdf.numPages; i++) {
                const page = await pdf.getPage(i);
                const content = await page.getTextContent();
                const pageStr = content.items.map(it => it.str + (it.hasEOL ? '\n' : ' ')).join('');
                fullText += `--- Page ${i} ---\n${pageStr.trim()}\n\n`;
            }
            document.getElementById('pdf2txt-output').value =
                fullText.trim() || 'No selectable text found. (If this is a scanned PDF, convert it to images and use OCR!)';
            document.getElementById('pdf2txt-result').classList.remove('hidden');
            st.innerHTML = `<i class='fa-solid fa-circle-check' style='color:var(--green);'></i> Extracted text from ${pdf.numPages} page(s)!`;
        } catch (err) {
            console.error(err);
            st.innerHTML = '❌ Error reading PDF text.';
        }
    });

    document.getElementById('pdf2txt-copy').onclick = () => {
        const ta = document.getElementById('pdf2txt-output');
        ta.select();
        document.execCommand('copy');
        showToast('Copied to clipboard!');
    };

    document.getElementById('pdf2txt-dl-txt').onclick = () => {
        const base = pdf2TxtFile ? pdf2TxtFile.name.replace(/\.pdf$/i, '') : 'Extracted';
        triggerBlobDownload(
            new Blob([document.getElementById('pdf2txt-output').value], { type: 'text/plain;charset=utf-8' }),
            `${base}.txt`
        );
    };

    document.getElementById('pdf2txt-dl-doc').onclick = () => {
        const base = pdf2TxtFile ? pdf2TxtFile.name.replace(/\.pdf$/i, '') : 'Extracted';
        const escaped = document.getElementById('pdf2txt-output').value
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/\n/g, '<br>');
        const docHtml = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="utf-8"><title>${base}</title></head><body style="font-family:Calibri,Arial,sans-serif;font-size:11pt;line-height:1.5;">${escaped}</body></html>`;
        triggerBlobDownload(new Blob(['\ufeff', docHtml], { type: 'application/msword' }), `${base}.doc`);
        showToast('Word (.doc) file downloaded!');
    };
})();