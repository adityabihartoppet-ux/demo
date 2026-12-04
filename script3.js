// =========================================================================
// SCRIPT 3: ALL 5 IMAGE & EXAM FORM TOOLS
// Depends on helpers from script1.js: showToast, readFileAsDataURL,
// triggerBlobDownload, injectJpegDpi
// =========================================================================

// =========================================================================
// 1. PHOTO EDITOR + EXAM PRESETS + MAGIC SCAN + DOP STRIP + TRUE 300 DPI
// =========================================================================
(() => {
    const imgUpload = document.getElementById('image-upload');
    const cropperImgEl = document.getElementById('cropper-image');
    if (!imgUpload || !cropperImgEl) return;

    let cropper = null;
    let originalImgName = '';
    let activePresetKey = 'custom';
    let extraScanFilter = '';

    const EXAM_PRESETS = {
        custom: {
            label: 'Free / Custom',
            aspectRatio: NaN,
            width: null,
            height: null,
            targetKB: null,
            format: 'image/jpeg',
            dpi: 300,
            note: ''
        },
        passport: {
            label: 'Passport (3.5×4.5cm)',
            aspectRatio: 3.5 / 4.5,
            width: 413,
            height: 531,
            targetKB: 48,
            format: 'image/jpeg',
            dpi: 300,
            note: 'Passport Preset: 413×531 px @ True 300 DPI, <50 KB (.JPG)'
        },
        ssc: {
            label: 'SSC / UPSC Photo',
            aspectRatio: 200 / 230,
            width: 200,
            height: 230,
            targetKB: 45,
            format: 'image/jpeg',
            dpi: 200,
            note: 'SSC/UPSC Preset: 200×230 px @ True 200 DPI, <50 KB (.JPG)'
        },
        signature: {
            label: 'Exam Signature',
            aspectRatio: 3 / 1,
            width: 300,
            height: 100,
            targetKB: 18,
            format: 'image/jpeg',
            dpi: 200,
            note: 'Signature Preset: 300×100 px @ 200 DPI, <20 KB (.JPG)'
        },
        postcard: {
            label: 'Postcard 4×6',
            aspectRatio: 4 / 6,
            width: 600,
            height: 900,
            targetKB: 185,
            format: 'image/jpeg',
            dpi: 300,
            note: 'Postcard Preset: 600×900 px @ True 300 DPI, <200 KB (.JPG)'
        },
        doc: {
            label: 'Aadhaar / PAN Scan',
            aspectRatio: 1000 / 630,
            width: 1000,
            height: 630,
            targetKB: 190,
            format: 'image/jpeg',
            dpi: 200,
            note: 'ID Card Preset: 1000×630 px, <200 KB (.JPG)'
        }
    };

    const bSlider = document.getElementById('filter-brightness');
    const cSlider = document.getElementById('filter-contrast');
    const sSlider = document.getElementById('filter-saturate');

    const updateFilterDisplay = () => {
        document.getElementById('bright-val').textContent = bSlider.value;
        document.getElementById('contrast-val').textContent = cSlider.value;
        document.getElementById('saturate-val').textContent = sSlider.value;
        const img = document.querySelector('.cropper-view-box img');
        if (img) {
            img.style.filter = `brightness(${bSlider.value}%) contrast(${cSlider.value}%) saturate(${sSlider.value}%) ${extraScanFilter}`.trim();
        }
    };

    [bSlider, cSlider, sSlider].forEach(s => s.addEventListener('input', updateFilterDisplay));

    // Magic Doc Scan & Crisp B&W Filters
    document.getElementById('magic-scan-btn').onclick = () => {
        bSlider.value = 118;
        cSlider.value = 155;
        sSlider.value = 115;
        extraScanFilter = '';
        updateFilterDisplay();
        showToast('Magic Doc Scan filter applied!');
    };

    document.getElementById('bw-scan-btn').onclick = () => {
        bSlider.value = 120;
        cSlider.value = 175;
        sSlider.value = 0;
        extraScanFilter = 'grayscale(100%)';
        updateFilterDisplay();
        showToast('Crisp B&W Scan filter applied!');
    };

    // DOP Strip & Background Padding Toggles
    document.getElementById('enable-dop-strip').addEventListener('change', (e) => {
        document.getElementById('dop-fields').classList.toggle('hidden', !e.target.checked);
        const dopDate = document.getElementById('dop-date');
        if (e.target.checked && !dopDate.value) {
            dopDate.valueAsDate = new Date();
        }
    });

    document.getElementById('maintain-ratio').addEventListener('change', (e) => {
        document.getElementById('bg-color-group').classList.toggle('hidden', !e.target.checked);
    });

    // 1-Click Exam Preset Pills
    document.querySelectorAll('.preset-pill').forEach(btn => {
        btn.addEventListener('click', () => {
            activePresetKey = btn.dataset.preset;
            const p = EXAM_PRESETS[activePresetKey];
            document.querySelectorAll('.preset-pill').forEach(b => b.classList.toggle('active', b === btn));
            if (cropper) cropper.setAspectRatio(p.aspectRatio);

            const banner = document.getElementById('preset-info-banner');
            if (activePresetKey === 'custom') {
                banner.classList.add('hidden');
            } else {
                document.getElementById('img-width').value = p.width;
                document.getElementById('img-height').value = p.height;
                document.getElementById('img-size').value = p.targetKB;
                document.getElementById('img-format').value = p.format;
                document.getElementById('img-dpi').value = p.dpi;
                banner.textContent = p.note;
                banner.classList.remove('hidden');
            }
        });
    });

    // Rotate & Reset Controls
    document.getElementById('crop-rotate-left').onclick = () => cropper && cropper.rotate(-90);
    document.getElementById('crop-rotate-right').onclick = () => cropper && cropper.rotate(90);
    document.getElementById('crop-reset-filters').onclick = () => {
        bSlider.value = 100;
        cSlider.value = 100;
        sSlider.value = 100;
        extraScanFilter = '';
        updateFilterDisplay();
    };

    // Load Uploaded Image into Cropper
    imgUpload.addEventListener('change', async (e) => {
        const f = e.target.files[0];
        if (!f) return;
        try {
            originalImgName = f.name.replace(/\.[^/.]+$/, '');
            document.getElementById('img-size').value = Math.round(f.size / 1024);
            const url = await readFileAsDataURL(f);

            cropperImgEl.src = url;
            document.getElementById('upload-section').classList.add('hidden');
            document.getElementById('options-section').classList.remove('hidden');
            document.getElementById('result-section').classList.add('hidden');

            if (cropper) cropper.destroy();
            activePresetKey = 'custom';
            extraScanFilter = '';
            document.querySelectorAll('.preset-pill').forEach(b => b.classList.toggle('active', b.dataset.preset === 'custom'));
            document.getElementById('preset-info-banner').classList.add('hidden');

            cropper = new Cropper(cropperImgEl, {
                viewMode: 1,
                autoCropArea: 1,
                ready() {
                    bSlider.value = 100;
                    cSlider.value = 100;
                    sSlider.value = 100;
                    updateFilterDisplay();
                },
                crop(ev) {
                    if (activePresetKey === 'custom') {
                        document.getElementById('img-width').value = Math.max(1, Math.round(ev.detail.width));
                        document.getElementById('img-height').value = Math.max(1, Math.round(ev.detail.height));
                    }
                }
            });
        } catch (err) {
            console.error(err);
            showToast('Failed to load image.');
        }
    });

    // Apply Edits, DOP Strip, Target KB Compression & True DPI Metadata
    document.getElementById('edit-btn').addEventListener('click', () => {
        if (!cropper) return;
        const newW = parseInt(document.getElementById('img-width').value, 10);
        const newH = parseInt(document.getElementById('img-height').value, 10);
        if (!newW || !newH || newW < 1 || newH < 1) {
            return showToast('Enter valid Width & Height.');
        }

        const format = document.getElementById('img-format').value;
        const targetKB = parseInt(document.getElementById('img-size').value, 10);
        const dpi = parseInt(document.getElementById('img-dpi').value, 10) || 300;
        const addBg = document.getElementById('maintain-ratio').checked;
        const bgColor = document.getElementById('bg-color').value;
        const useDop = document.getElementById('enable-dop-strip').checked;

        try {
            const cropped = cropper.getCroppedCanvas();
            const fCan = document.createElement('canvas');
            fCan.width = cropped.width;
            fCan.height = cropped.height;
            const fCtx = fCan.getContext('2d');
            fCtx.filter = `brightness(${bSlider.value}%) contrast(${cSlider.value}%) saturate(${sSlider.value}%) ${extraScanFilter}`.trim();
            fCtx.drawImage(cropped, 0, 0);

            const finCan = document.createElement('canvas');
            finCan.width = newW;
            finCan.height = newH;
            const ctx = finCan.getContext('2d');
            const stripH = useDop ? Math.max(36, Math.round(newH * 0.17)) : 0;
            const imgAreaH = newH - stripH;

            if (format === 'image/jpeg' || addBg) {
                ctx.fillStyle = addBg ? bgColor : '#FFFFFF';
                ctx.fillRect(0, 0, newW, newH);
            }

            if (addBg) {
                const ratio = Math.min(newW / fCan.width, imgAreaH / fCan.height);
                const dW = fCan.width * ratio;
                const dH = fCan.height * ratio;
                ctx.drawImage(fCan, (newW - dW) / 2, (imgAreaH - dH) / 2, dW, dH);
            } else {
                ctx.drawImage(fCan, 0, 0, newW, imgAreaH);
            }

            // Draw Name & Date (DOP) White Strip at Bottom
            if (useDop) {
                ctx.fillStyle = '#FFFFFF';
                ctx.fillRect(0, imgAreaH, newW, stripH);
                ctx.strokeStyle = '#000000';
                ctx.lineWidth = Math.max(1, newW * 0.004);
                ctx.beginPath();
                ctx.moveTo(0, imgAreaH);
                ctx.lineTo(newW, imgAreaH);
                ctx.stroke();

                const nameTxt = document.getElementById('dop-name').value.trim().toUpperCase();
                const rawDate = document.getElementById('dop-date').value;
                let dateTxt = '';
                if (rawDate) {
                    const [y, m, d] = rawDate.split('-');
                    dateTxt = `DOP: ${d}-${m}-${y}`;
                }

                const lines = [nameTxt, dateTxt].filter(Boolean);
                ctx.fillStyle = '#000000';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';

                lines.forEach((line, idx) => {
                    let fontSize = Math.max(10, Math.round(stripH * (lines.length === 2 ? 0.36 : 0.48)));
                    ctx.font = `bold ${fontSize}px Arial, sans-serif`;
                    while (ctx.measureText(line).width > newW * 0.92 && fontSize > 8) {
                        fontSize--;
                        ctx.font = `bold ${fontSize}px Arial, sans-serif`;
                    }
                    const yPos = lines.length === 2
                        ? imgAreaH + stripH * (idx === 0 ? 0.32 : 0.72)
                        : imgAreaH + stripH * 0.52;
                    ctx.fillText(line, newW / 2, yPos);
                });
            }

            // Binary-search JPEG quality to hit Target Size (KB)
            let dataUrl = finCan.toDataURL(format, 0.95);
            if (targetKB && format === 'image/jpeg') {
                if (Math.round((dataUrl.length * 0.75) / 1024) > targetKB) {
                    let lo = 0.05;
                    let hi = 0.95;
                    let best = finCan.toDataURL(format, lo);
                    for (let i = 0; i < 10; i++) {
                        const mid = (lo + hi) / 2;
                        const test = finCan.toDataURL(format, mid);
                        if (Math.round((test.length * 0.75) / 1024) <= targetKB) {
                            best = test;
                            lo = mid;
                        } else {
                            hi = mid;
                        }
                    }
                    dataUrl = best;
                }
            }

            // Inject true DPI into JPEG JFIF header
            if (format === 'image/jpeg') {
                dataUrl = injectJpegDpi(dataUrl, dpi);
            }

            const kb = Math.round((dataUrl.length * 0.75) / 1024);
            document.getElementById('result-img').src = dataUrl;
            const dl = document.getElementById('download-link');
            dl.href = dataUrl;
            dl.download = `${originalImgName}_${activePresetKey}${format === 'image/jpeg' ? '.jpg' : '.png'}`;
            document.getElementById('final-info').innerHTML =
                `<b>Size:</b> ~${kb} KB &nbsp;|&nbsp; <b>Dimensions:</b> ${newW}×${newH} px ${format === 'image/jpeg' ? `&nbsp;|&nbsp; <b>DPI:</b> ${dpi} DPI` : ''}`;

            document.getElementById('options-section').classList.add('hidden');
            document.getElementById('result-section').classList.remove('hidden');
            showToast('Photo processed with True DPI!');
        } catch (err) {
            console.error(err);
            showToast('Error processing photo.');
        }
    });

    document.getElementById('reset-btn').onclick = () => {
        imgUpload.value = '';
        if (cropper) {
            cropper.destroy();
            cropper = null;
        }
        document.getElementById('result-section').classList.add('hidden');
        document.getElementById('upload-section').classList.remove('hidden');
    };
})();


// =========================================================================
// 2. PASSPORT PHOTO PRINT SHEET MAKER (4x6 & A4 @ 300 DPI)
// =========================================================================
(() => {
    const sheetUpload = document.getElementById('sheet-upload');
    if (!sheetUpload) return;

    let sheetSourceUrl = '';
    let sheetFinalDataUrl = '';
    let sheetPaperType = '4x6';

    sheetUpload.addEventListener('change', async (e) => {
        const f = e.target.files[0];
        if (!f) return;
        try {
            sheetSourceUrl = await readFileAsDataURL(f);
            document.getElementById('sheet-info').innerHTML =
                `<i class="fa-solid fa-image" style="color:var(--pink);"></i> Ready: ${f.name}`;
            document.getElementById('sheet-workspace').classList.remove('hidden');
            document.getElementById('sheet-result').classList.add('hidden');
        } catch (err) {
            console.error(err);
            showToast('Could not read image.');
        }
    });

    document.getElementById('generate-sheet-btn').addEventListener('click', async () => {
        if (!sheetSourceUrl) return;
        sheetPaperType = document.getElementById('sheet-paper').value;
        const photoType = document.getElementById('sheet-photo-size').value;
        const copiesChoice = document.getElementById('sheet-copies').value;
        const drawBorder = document.getElementById('sheet-cut-border').checked;

        // Exact 300 DPI pixel dimensions
        const sheetW = sheetPaperType === '4x6' ? 1800 : 2480; // 6x4 landscape or A4 portrait
        const sheetH = sheetPaperType === '4x6' ? 1200 : 3508;
        const pW = photoType === '2x2' ? 600 : 413;
        const pH = photoType === '2x2' ? 600 : 531;
        const gap = 28;
        const margin = 45;

        const cols = Math.floor((sheetW - margin * 2 + gap) / (pW + gap));
        const rows = Math.floor((sheetH - margin * 2 + gap) / (pH + gap));
        const maxFit = cols * rows;
        const totalCopies = copiesChoice === 'auto' ? maxFit : Math.min(parseInt(copiesChoice, 10), maxFit);

        try {
            const img = new Image();
            await new Promise((res, rej) => {
                img.onload = res;
                img.onerror = rej;
                img.src = sheetSourceUrl;
            });

            const c = document.createElement('canvas');
            c.width = sheetW;
            c.height = sheetH;
            const ctx = c.getContext('2d');
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(0, 0, sheetW, sheetH);

            const usedW = cols * pW + (cols - 1) * gap;
            const startX = Math.round((sheetW - usedW) / 2);
            const startY = margin;

            for (let i = 0; i < totalCopies; i++) {
                const col = i % cols;
                const row = Math.floor(i / cols);
                const x = startX + col * (pW + gap);
                const y = startY + row * (pH + gap);

                // Center-crop cover fit
                const srcRatio = img.width / img.height;
                const dstRatio = pW / pH;
                let sx = 0, sy = 0, sw = img.width, sh = img.height;
                if (srcRatio > dstRatio) {
                    sw = img.height * dstRatio;
                    sx = (img.width - sw) / 2;
                } else {
                    sh = img.width / dstRatio;
                    sy = (img.height - sh) / 2;
                }

                ctx.drawImage(img, sx, sy, sw, sh, x, y, pW, pH);
                if (drawBorder) {
                    ctx.strokeStyle = '#94a3b8';
                    ctx.lineWidth = 2;
                    ctx.strokeRect(x, y, pW, pH);
                }
            }

            sheetFinalDataUrl = injectJpegDpi(c.toDataURL('image/jpeg', 0.95), 300);
            document.getElementById('sheet-preview-img').src = sheetFinalDataUrl;
            const dlJpg = document.getElementById('sheet-dl-jpg');
            dlJpg.href = sheetFinalDataUrl;
            dlJpg.download = `Passport_Sheet_${sheetPaperType}_${totalCopies}copies_300DPI.jpg`;
            document.getElementById('sheet-result-info').innerHTML =
                `<b>${totalCopies} Copies</b> arranged on <b>${sheetPaperType.toUpperCase()}</b> (${sheetW}×${sheetH} px @ True 300 DPI)`;
            document.getElementById('sheet-result').classList.remove('hidden');
            showToast(`Print sheet ready with ${totalCopies} copies!`);
        } catch (err) {
            console.error(err);
            showToast('Error generating print sheet.');
        }
    });

    document.getElementById('sheet-dl-pdf').onclick = () => {
        if (!sheetFinalDataUrl) return;
        const { jsPDF } = window.jspdf;
        const pdf = sheetPaperType === '4x6'
            ? new jsPDF('l', 'mm', [152.4, 101.6])
            : new jsPDF('p', 'mm', 'a4');
        pdf.addImage(sheetFinalDataUrl, 'JPEG', 0, 0, pdf.internal.pageSize.getWidth(), pdf.internal.pageSize.getHeight());
        pdf.save(`Passport_Sheet_${sheetPaperType}_Print.pdf`);
        showToast('Print-ready PDF downloaded!');
    };
})();


// =========================================================================
// 3. DIGITAL SIGNATURE PAD
// =========================================================================
(() => {
    const sigCanvas = document.getElementById('sig-canvas');
    if (!sigCanvas) return;

    const sigCtx = sigCanvas.getContext('2d');
    let sigDrawing = false;
    let sigStrokes = [];
    let curStroke = [];

    const redrawSignature = () => {
        sigCtx.clearRect(0, 0, sigCanvas.width, sigCanvas.height);
        sigCtx.lineCap = 'round';
        sigCtx.lineJoin = 'round';
        sigStrokes.forEach(s => {
            if (s.points.length < 2) return;
            sigCtx.strokeStyle = s.color;
            sigCtx.lineWidth = s.width;
            sigCtx.beginPath();
            sigCtx.moveTo(s.points[0].x, s.points[0].y);
            for (let i = 1; i < s.points.length; i++) {
                sigCtx.lineTo(s.points[i].x, s.points[i].y);
            }
            sigCtx.stroke();
        });
    };

    const resizeSigCanvas = () => {
        const rect = sigCanvas.parentElement.getBoundingClientRect();
        if (rect.width > 0) {
            sigCanvas.width = rect.width;
            sigCanvas.height = 220;
            redrawSignature();
        }
    };
    // Expose globally so script1.js can call it when opening tool-signature-pad
    window.resizeSigCanvas = resizeSigCanvas;
    window.addEventListener('resize', resizeSigCanvas);

    document.getElementById('sig-width').oninput = (e) => {
        document.getElementById('sig-width-val').textContent = e.target.value;
    };

    const getSigPos = (e) => {
        const r = sigCanvas.getBoundingClientRect();
        const pt = e.touches ? e.touches[0] : e;
        return { x: pt.clientX - r.left, y: pt.clientY - r.top };
    };

    const startSig = (e) => {
        if (e.touches) e.preventDefault();
        sigDrawing = true;
        curStroke = {
            color: document.getElementById('sig-color').value,
            width: parseInt(document.getElementById('sig-width').value, 10),
            points: [getSigPos(e)]
        };
        sigStrokes.push(curStroke);
    };

    const moveSig = (e) => {
        if (!sigDrawing) return;
        if (e.touches) e.preventDefault();
        curStroke.points.push(getSigPos(e));
        redrawSignature();
    };

    const endSig = () => { sigDrawing = false; };

    sigCanvas.addEventListener('mousedown', startSig);
    sigCanvas.addEventListener('mousemove', moveSig);
    window.addEventListener('mouseup', endSig);
    sigCanvas.addEventListener('touchstart', startSig, { passive: false });
    sigCanvas.addEventListener('touchmove', moveSig, { passive: false });
    sigCanvas.addEventListener('touchend', endSig);

    document.getElementById('sig-undo-btn').onclick = () => {
        sigStrokes.pop();
        redrawSignature();
    };

    document.getElementById('sig-clear-btn').onclick = () => {
        sigStrokes = [];
        redrawSignature();
    };

    document.getElementById('sig-dl-png').onclick = () => {
        if (!sigStrokes.length) return showToast('Please draw your signature first.');
        const a = document.createElement('a');
        a.href = sigCanvas.toDataURL('image/png');
        a.download = 'Signature_Transparent.png';
        a.click();
        showToast('Transparent PNG downloaded!');
    };

    document.getElementById('sig-dl-jpg').onclick = () => {
        if (!sigStrokes.length) return showToast('Please draw your signature first.');
        const out = document.createElement('canvas');
        out.width = 300;
        out.height = 100;
        const ctx = out.getContext('2d');
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, 300, 100);
        ctx.drawImage(sigCanvas, 0, 0, 300, 100);
        const url = injectJpegDpi(out.toDataURL('image/jpeg', 0.82), 200);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'Exam_Signature_300x100.jpg';
        a.click();
        showToast('Exam Signature (<20KB JPG) downloaded!');
    };
})();


// =========================================================================
// 4. BULK IMAGE FORMAT CONVERTER (WEBP <-> JPG <-> PNG)
// =========================================================================
(() => {
    const bulkUpload = document.getElementById('bulk-img-upload');
    if (!bulkUpload) return;

    let bulkFiles = [];
    let bulkConverted = [];

    document.getElementById('bulk-quality').oninput = (e) => {
        document.getElementById('bulk-q-val').textContent = e.target.value;
    };

    bulkUpload.addEventListener('change', (e) => {
        bulkFiles = Array.from(e.target.files).filter(f => f.type.startsWith('image/'));
        if (!bulkFiles.length) return;
        document.getElementById('bulk-img-info').innerHTML =
            `<i class="fa-solid fa-images" style="color:var(--teal);"></i> Selected <b>${bulkFiles.length}</b> image(s)`;
        document.getElementById('bulk-img-workspace').classList.remove('hidden');
        document.getElementById('bulk-result').classList.add('hidden');
    });

    document.getElementById('bulk-convert-btn').addEventListener('click', async () => {
        if (!bulkFiles.length) return;
        const btn = document.getElementById('bulk-convert-btn');
        const fmt = document.getElementById('bulk-target-format').value;
        const ext = fmt === 'image/png' ? 'png' : fmt === 'image/webp' ? 'webp' : 'jpg';
        const q = parseInt(document.getElementById('bulk-quality').value, 10) / 100;
        const grid = document.getElementById('bulk-grid');
        const st = document.getElementById('bulk-status');

        btn.disabled = true;
        grid.innerHTML = '';
        bulkConverted = [];
        st.classList.remove('hidden');
        st.innerHTML = "<i class='fa-solid fa-spinner fa-spin'></i> Converting images...";

        try {
            for (const f of bulkFiles) {
                const url = await readFileAsDataURL(f);
                const img = new Image();
                await new Promise((res, rej) => {
                    img.onload = res;
                    img.onerror = rej;
                    img.src = url;
                });

                const c = document.createElement('canvas');
                c.width = img.width;
                c.height = img.height;
                const ctx = c.getContext('2d');
                if (fmt === 'image/jpeg') {
                    ctx.fillStyle = '#FFFFFF';
                    ctx.fillRect(0, 0, c.width, c.height);
                }
                ctx.drawImage(img, 0, 0);

                const outUrl = c.toDataURL(fmt, q);
                const outName = f.name.replace(/\.[^/.]+$/, '') + '.' + ext;
                bulkConverted.push({ outName, outUrl });

                const card = document.createElement('div');
                card.className = 'page-card';
                card.innerHTML = `<img src="${outUrl}" alt="${outName}"><span>${outName}</span><a href="${outUrl}" download="${outName}" class="btn-link btn-teal"><i class="fa-solid fa-download"></i> Save</a>`;
                grid.appendChild(card);
            }
            st.innerHTML = `<i class='fa-solid fa-circle-check' style='color:var(--green);'></i> Converted ${bulkConverted.length} image(s) to .${ext.toUpperCase()}!`;
            document.getElementById('bulk-result').classList.remove('hidden');
        } catch (err) {
            console.error(err);
            st.innerHTML = '❌ Error converting some images.';
        } finally {
            btn.disabled = false;
        }
    });

    document.getElementById('bulk-zip-btn').addEventListener('click', async () => {
        if (!bulkConverted.length) return;
        const zip = new JSZip();
        bulkConverted.forEach(it => zip.file(it.outName, it.outUrl.split(',')[1], { base64: true }));
        const blob = await zip.generateAsync({ type: 'blob' });
        triggerBlobDownload(blob, 'Converted_Images.zip');
        showToast('Converted images ZIP downloaded!');
    });
})();


// =========================================================================
// 5. IMAGE TO TEXT (OCR — ENGLISH + HINDI)
// =========================================================================
(() => {
    const ocrUpload = document.getElementById('ocr-upload');
    if (!ocrUpload) return;

    let ocrFile = null;

    ocrUpload.addEventListener('change', (e) => {
        ocrFile = e.target.files[0];
        if (!ocrFile) return;
        document.getElementById('ocr-file-info').innerHTML =
            `<i class="fa-solid fa-image" style="color:var(--green);"></i> ${ocrFile.name}`;
        document.getElementById('ocr-workspace').classList.remove('hidden');
        document.getElementById('ocr-result-box').classList.add('hidden');
    });

    document.getElementById('ocr-start-btn').addEventListener('click', async () => {
        if (!ocrFile) return;
        const btn = document.getElementById('ocr-start-btn');
        const st = document.getElementById('ocr-status');
        const barWrap = document.getElementById('ocr-progress-wrap');
        const bar = document.getElementById('ocr-progress-bar');
        const lang = document.getElementById('ocr-lang').value;

        btn.disabled = true;
        st.classList.remove('hidden');
        barWrap.classList.remove('hidden');
        bar.style.width = '5%';
        st.innerHTML = "<i class='fa-solid fa-spinner fa-spin'></i> Loading OCR Engine (first time takes a few seconds)...";

        try {
            const { data: { text } } = await Tesseract.recognize(ocrFile, lang, {
                logger: m => {
                    if (m.status === 'recognizing text') {
                        const pct = Math.round(m.progress * 100);
                        bar.style.width = pct + '%';
                        st.innerHTML = `<i class='fa-solid fa-spinner fa-spin'></i> Reading text: ${pct}%`;
                    }
                }
            });
            document.getElementById('ocr-output').value = text.trim();
            document.getElementById('ocr-result-box').classList.remove('hidden');
            st.innerHTML = "<i class='fa-solid fa-circle-check' style='color:var(--green);'></i> Text extracted successfully!";
            bar.style.width = '100%';
        } catch (err) {
            console.error(err);
            st.innerHTML = '❌ OCR failed. Check internet connection for language pack.';
        } finally {
            btn.disabled = false;
        }
    });

    document.getElementById('ocr-copy-btn').onclick = async () => {
        const ta = document.getElementById('ocr-output');
        try {
            await navigator.clipboard.writeText(ta.value);
        } catch {
            ta.select();
            document.execCommand('copy');
        }
        showToast('Text copied to clipboard!');
    };

    document.getElementById('ocr-dl-txt').onclick = () => {
        const blob = new Blob([document.getElementById('ocr-output').value], { type: 'text/plain;charset=utf-8' });
        triggerBlobDownload(blob, 'Extracted_Text.txt');
    };
})();