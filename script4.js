// =========================================================================
// SCRIPT 4: DOCS/SLIDES TO PDF, FILE RENAMER & QR CODE GENERATOR
// Depends on helpers from script1.js: showToast, triggerBlobDownload
// =========================================================================

// =========================================================================
// 1. DOCS, SLIDES & DAILY FILES TO PDF (DOCX, PPTX, XLSX, CSV, TXT, MD, HTML)
// =========================================================================
(() => {
    const officeUpload = document.getElementById('office-upload');
    if (!officeUpload) return;

    let officeFile = null;
    let officeExt = '';

    officeUpload.addEventListener('change', (e) => {
        officeFile = e.target.files[0];
        if (!officeFile) return;

        officeExt = officeFile.name.split('.').pop().toLowerCase();
        document.getElementById('office-file-info').innerHTML =
            `<i class="fa-solid fa-file" style="color:var(--red);"></i> ${officeFile.name}`;
        document.getElementById('office-type-display').value = `.${officeExt.toUpperCase()} Document`;
        document.getElementById('office-out-name').value = officeFile.name.replace(/\.[^/.]+$/, '');
        document.getElementById('office-slide-theme-wrap').classList.toggle('hidden', officeExt !== 'pptx');
        document.getElementById('office-workspace').classList.remove('hidden');
        document.getElementById('office-status').classList.add('hidden');
        document.getElementById('office-preview-grid').classList.add('hidden');
    });

    /**
     * Renders a tall HTML element into a paginated A4 PDF using html2canvas + jsPDF.
     */
    const htmlElementToA4Pdf = async (element, outName) => {
        const canvas = await html2canvas(element, {
            scale: 2,
            useCORS: true,
            backgroundColor: '#ffffff'
        });

        const { jsPDF } = window.jspdf;
        const pdf = new jsPDF('p', 'mm', 'a4');
        const pageW = 210;
        const pageH = 297;
        const margin = 10;
        const imgW = pageW - margin * 2;
        const imgH = (canvas.height * imgW) / canvas.width;
        const pageContentH = pageH - margin * 2;

        let heightLeft = imgH;
        let position = margin;
        const imgData = canvas.toDataURL('image/jpeg', 0.94);

        pdf.addImage(imgData, 'JPEG', margin, position, imgW, imgH);
        heightLeft -= pageContentH;

        while (heightLeft > 2) {
            position = margin - (imgH - heightLeft);
            pdf.addPage();
            pdf.addImage(imgData, 'JPEG', margin, position, imgW, imgH);
            heightLeft -= pageContentH;
        }
        pdf.save(outName);
    };

    /**
     * Parses a .PPTX archive (XML slides + embedded media) and renders
     * clean 16:9 widescreen PDF slides with theme support.
     */
    const convertPptxToPdf = async (file, outName, statusEl) => {
        const zip = await JSZip.loadAsync(file);
        const slidePaths = Object.keys(zip.files)
            .filter(p => /^ppt\/slides\/slide\d+\.xml$/.test(p))
            .sort((a, b) => parseInt(a.match(/\d+/)[0], 10) - parseInt(b.match(/\d+/)[0], 10));

        if (!slidePaths.length) {
            throw new Error('No slides found in PPTX.');
        }

        const theme = document.getElementById('office-slide-theme').value;
        const stage = document.getElementById('render-stage');
        const previewGrid = document.getElementById('office-preview-grid');
        previewGrid.innerHTML = '';
        previewGrid.classList.remove('hidden');

        const { jsPDF } = window.jspdf;
        const pdf = new jsPDF('l', 'mm', [254, 142.875]); // 16:9 Widescreen

        const bgMap = { clean: '#ffffff', modern: '#f8fafc', dark: '#0f172a' };
        const txtMap = { clean: '#111827', modern: '#0f172a', dark: '#f8fafc' };
        const titleBg = { clean: 'transparent', modern: '#2563eb', dark: '#1e293b' };
        const titleCol = { clean: '#1e3a8a', modern: '#ffffff', dark: '#38bdf8' };

        for (let i = 0; i < slidePaths.length; i++) {
            statusEl.innerHTML = `<i class='fa-solid fa-spinner fa-spin'></i> Rendering Slide ${i + 1} of ${slidePaths.length}...`;

            const xmlText = await zip.files[slidePaths[i]].async('string');
            const xmlDoc = new DOMParser().parseFromString(xmlText, 'application/xml');

            // Extract text paragraphs from slide XML
            const paragraphs = [];
            const pNodes = xmlDoc.getElementsByTagName('a:p');
            for (const pNode of pNodes) {
                let line = '';
                const tNodes = pNode.getElementsByTagName('a:t');
                for (const t of tNodes) line += t.textContent;
                if (line.trim()) paragraphs.push(line.trim());
            }

            // Extract embedded images referenced in slide relationships
            const slideImgs = [];
            const relPath = slidePaths[i].replace('ppt/slides/', 'ppt/slides/_rels/') + '.rels';
            if (zip.files[relPath]) {
                const relXml = new DOMParser().parseFromString(
                    await zip.files[relPath].async('string'),
                    'application/xml'
                );
                const rels = relXml.getElementsByTagName('Relationship');
                for (const rel of rels) {
                    const target = rel.getAttribute('Target') || '';
                    if (target.includes('../media/')) {
                        const mediaPath = 'ppt/' + target.replace('../', '');
                        const mf = zip.files[mediaPath];
                        if (mf && /\.(png|jpe?g|gif|webp)$/i.test(mediaPath)) {
                            const b64 = await mf.async('base64');
                            const ext = mediaPath.split('.').pop().toLowerCase();
                            const mime = ext === 'png' ? 'image/png' : 'image/jpeg';
                            slideImgs.push(`data:${mime};base64,${b64}`);
                        }
                    }
                }
            }

            const title = paragraphs.length ? paragraphs[0] : `Slide ${i + 1}`;
            const bullets = paragraphs.slice(1);

            stage.style.width = '960px';
            stage.style.padding = '0';
            stage.innerHTML = `
                <div style="width:960px; height:540px; background:${bgMap[theme]}; color:${txtMap[theme]}; display:flex; flex-direction:column; position:relative; overflow:hidden; font-family:Poppins,Arial,sans-serif; border:1px solid #cbd5e1;">
                    <div style="padding:26px 42px; background:${titleBg[theme]}; color:${titleCol[theme]}; font-size:28px; font-weight:700; border-bottom:${theme === 'clean' ? '2px solid #e2e8f0' : 'none'};">
                        ${title.replace(/</g, '&lt;')}
                    </div>
                    <div style="flex:1; padding:26px 42px; display:flex; gap:24px; align-items:flex-start; overflow:hidden;">
                        ${bullets.length
                            ? `<ul style="flex:1; margin:0; padding-left:22px; font-size:18px; line-height:1.55;">${bullets.slice(0, 10).map(b => `<li style="margin-bottom:8px;">${b.replace(/</g, '&lt;')}</li>`).join('')}</ul>`
                            : ''}
                        ${slideImgs.length
                            ? `<div style="flex:${bullets.length ? '0 0 360px' : '1'}; display:flex; flex-wrap:wrap; gap:10px; justify-content:center; align-items:center; max-height:380px;">${slideImgs.slice(0, 2).map(src => `<img src="${src}" style="max-width:100%; max-height:350px; object-fit:contain; border-radius:8px;">`).join('')}</div>`
                            : ''}
                    </div>
                    <div style="position:absolute; bottom:14px; right:26px; font-size:13px; opacity:0.6;">Slide ${i + 1} / ${slidePaths.length}</div>
                </div>`;

            const canvas = await html2canvas(stage.firstElementChild, { scale: 1.8, useCORS: true });
            const slideImgUrl = canvas.toDataURL('image/jpeg', 0.92);

            if (i > 0) pdf.addPage([254, 142.875], 'l');
            pdf.addImage(slideImgUrl, 'JPEG', 0, 0, 254, 142.875);

            const card = document.createElement('div');
            card.className = 'page-card';
            card.innerHTML = `<img src="${slideImgUrl}" style="height:100px;" alt="Slide ${i + 1}"><span>Slide ${i + 1}</span>`;
            previewGrid.appendChild(card);
        }

        // Restore stage default A4 styling
        stage.style.width = '794px';
        stage.style.padding = '36px';
        pdf.save(outName);
    };

    document.getElementById('office-convert-btn').addEventListener('click', async () => {
        if (!officeFile) return;

        const btn = document.getElementById('office-convert-btn');
        const st = document.getElementById('office-status');
        const stage = document.getElementById('render-stage');
        const outName = (document.getElementById('office-out-name').value.trim() || 'Converted_Document').replace(/\.pdf$/i, '') + '.pdf';

        btn.disabled = true;
        st.classList.remove('hidden');
        st.innerHTML = "<i class='fa-solid fa-spinner fa-spin'></i> Converting to PDF...";

        try {
            if (officeExt === 'pptx') {
                await convertPptxToPdf(officeFile, outName, st);
            } else if (officeExt === 'docx') {
                const ab = await officeFile.arrayBuffer();
                const res = await mammoth.convertToHtml({ arrayBuffer: ab });
                stage.innerHTML = res.value || '<p>(Empty Document)</p>';
                await htmlElementToA4Pdf(stage, outName);
            } else if (officeExt === 'xlsx' || officeExt === 'xls' || officeExt === 'csv') {
                const ab = await officeFile.arrayBuffer();
                const wb = XLSX.read(ab, { type: 'array' });
                let html = '';
                wb.SheetNames.forEach(sn => {
                    html += `<h2 style="color:#1e293b; border-bottom:2px solid #cbd5e1; padding-bottom:4px;">${sn}</h2>` +
                        XLSX.utils.sheet_to_html(wb.Sheets[sn]);
                });
                stage.innerHTML = html;
                await htmlElementToA4Pdf(stage, outName);
            } else if (officeExt === 'html' || officeExt === 'htm') {
                stage.innerHTML = await officeFile.text();
                await htmlElementToA4Pdf(stage, outName);
            } else {
                // Plain Text (.txt) or Markdown (.md)
                let txt = await officeFile.text();
                if (officeExt === 'md') {
                    txt = txt
                        .replace(/&/g, '&amp;')
                        .replace(/</g, '&lt;')
                        .replace(/^### (.*$)/gim, '<h3>$1</h3>')
                        .replace(/^## (.*$)/gim, '<h2>$1</h2>')
                        .replace(/^# (.*$)/gim, '<h1>$1</h1>')
                        .replace(/\*\*(.*?)\*\*/gim, '<b>$1</b>')
                        .replace(/\n/g, '<br>');
                    stage.innerHTML = txt;
                } else {
                    stage.innerHTML = `<pre style="white-space:pre-wrap; font-family:Consolas,monospace; font-size:13px;">${txt.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</pre>`;
                }
                await htmlElementToA4Pdf(stage, outName);
            }

            st.innerHTML = `<i class='fa-solid fa-circle-check' style='color:var(--green);'></i> Converted &amp; Downloaded <b>${outName}</b>!`;
            showToast('File converted to PDF!');
        } catch (err) {
            console.error(err);
            st.innerHTML = '❌ Conversion failed. Make sure the file is valid and not password-protected.';
        } finally {
            stage.innerHTML = '';
            stage.style.width = '794px';
            stage.style.padding = '36px';
            btn.disabled = false;
        }
    });
})();


// =========================================================================
// 2. FILE RENAMER & EXTENSION CHANGER (SINGLE & BULK ZIP)
// =========================================================================
(() => {
    const renamerUpload = document.getElementById('renamer-upload');
    if (!renamerUpload) return;

    let renamerItems = []; // [{ file, baseName, ext }]

    const renderRenamerList = () => {
        const list = document.getElementById('rename-list');
        list.innerHTML = '';

        if (!renamerItems.length) {
            document.getElementById('renamer-workspace').classList.add('hidden');
            return;
        }
        document.getElementById('renamer-workspace').classList.remove('hidden');

        renamerItems.forEach((it) => {
            const row = document.createElement('div');
            row.className = 'rename-row';
            row.innerHTML = `
                <input type="text" class="rn-name" value="${it.baseName.replace(/"/g, '&quot;')}" placeholder="File name">
                <input type="text" class="rn-ext" value="${it.ext.replace(/"/g, '&quot;')}" placeholder="ext">
                <button type="button" class="btn-success btn-sm rn-dl"><i class="fa-solid fa-download"></i> Save</button>`;

            row.querySelector('.rn-name').oninput = (e) => {
                it.baseName = e.target.value;
            };
            row.querySelector('.rn-ext').oninput = (e) => {
                it.ext = e.target.value.replace(/^\.+/, '');
            };
            row.querySelector('.rn-dl').onclick = () => {
                const finalName = (it.baseName.trim() || 'renamed_file') + (it.ext.trim() ? '.' + it.ext.trim() : '');
                triggerBlobDownload(it.file, finalName);
                showToast(`Saved as ${finalName}`);
            };
            list.appendChild(row);
        });
    };

    renamerUpload.addEventListener('change', (e) => {
        Array.from(e.target.files).forEach(f => {
            const parts = f.name.split('.');
            const ext = parts.length > 1 ? parts.pop() : '';
            renamerItems.push({ file: f, baseName: parts.join('.'), ext });
        });
        e.target.value = '';
        renderRenamerList();
    });

    document.getElementById('renamer-add-more-btn').onclick = () => renamerUpload.click();
    document.getElementById('renamer-clear-btn').onclick = () => {
        renamerItems = [];
        renderRenamerList();
    };

    document.getElementById('apply-bulk-rename-btn').onclick = () => {
        const prefix = document.getElementById('rename-prefix').value;
        const newExt = document.getElementById('rename-bulk-ext').value.trim().replace(/^\.+/, '');
        renamerItems.forEach(it => {
            if (prefix && !it.baseName.startsWith(prefix)) {
                it.baseName = prefix + it.baseName;
            }
            if (newExt) {
                it.ext = newExt;
            }
        });
        renderRenamerList();
        showToast('Bulk rename settings applied!');
    };

    document.getElementById('download-all-renamed-zip').addEventListener('click', async () => {
        if (!renamerItems.length) return;
        const btn = document.getElementById('download-all-renamed-zip');
        btn.disabled = true;
        try {
            const zip = new JSZip();
            for (const it of renamerItems) {
                const finalName = (it.baseName.trim() || 'file') + (it.ext.trim() ? '.' + it.ext.trim() : '');
                zip.file(finalName, await it.file.arrayBuffer());
            }
            const blob = await zip.generateAsync({ type: 'blob' });
            triggerBlobDownload(blob, 'Renamed_Files.zip');
            showToast('Renamed files ZIP downloaded!');
        } catch (err) {
            console.error(err);
            showToast('Error creating ZIP archive.');
        } finally {
            btn.disabled = false;
        }
    });
})();


// =========================================================================
// 3. QR CODE GENERATOR (URL / TEXT, UPI PAYMENT, WI-FI)
// =========================================================================
(() => {
    const qrTypeSel = document.getElementById('qr-type');
    if (!qrTypeSel) return;

    qrTypeSel.addEventListener('change', () => {
        const v = qrTypeSel.value;
        document.getElementById('qr-fields-text').classList.toggle('hidden', v !== 'text');
        document.getElementById('qr-fields-upi').classList.toggle('hidden', v !== 'upi');
        document.getElementById('qr-fields-wifi').classList.toggle('hidden', v !== 'wifi');
    });

    document.getElementById('qr-generate-btn').addEventListener('click', () => {
        const type = qrTypeSel.value;
        let payload = '';

        if (type === 'text') {
            payload = document.getElementById('qr-text-input').value.trim();
            if (!payload) return showToast('Please enter a URL or text.');
        } else if (type === 'upi') {
            const pa = document.getElementById('qr-upi-id').value.trim();
            const pn = document.getElementById('qr-upi-name').value.trim() || 'Merchant';
            const am = document.getElementById('qr-upi-amt').value.trim();
            if (!pa) return showToast('Please enter a valid UPI ID.');
            payload = `upi://pay?pa=${encodeURIComponent(pa)}&pn=${encodeURIComponent(pn)}&cu=INR` +
                (am ? `&am=${encodeURIComponent(am)}` : '');
        } else {
            const ssid = document.getElementById('qr-wifi-ssid').value.trim();
            const pass = document.getElementById('qr-wifi-pass').value;
            const sec = document.getElementById('qr-wifi-sec').value;
            if (!ssid) return showToast('Please enter Wi-Fi Name (SSID).');
            payload = `WIFI:T:${sec};S:${ssid};P:${pass};;`;
        }

        try {
            const box = document.getElementById('qr-output-box');
            box.innerHTML = '';
            new QRCode(box, {
                text: payload,
                width: 300,
                height: 300,
                colorDark: document.getElementById('qr-color-dark').value,
                colorLight: document.getElementById('qr-color-light').value,
                correctLevel: QRCode.CorrectLevel.H
            });
            document.getElementById('qr-download-btn').classList.remove('hidden');
            showToast('QR Code generated!');
        } catch (err) {
            console.error(err);
            showToast('Error generating QR code.');
        }
    });

    document.getElementById('qr-download-btn').addEventListener('click', () => {
        const box = document.getElementById('qr-output-box');
        const qrCanvas = box.querySelector('canvas');
        const qrImg = box.querySelector('img');
        if (!qrCanvas && !qrImg) return showToast('Generate a QR code first.');

        const out = document.createElement('canvas');
        out.width = 360;
        out.height = 360;
        const ctx = out.getContext('2d');
        ctx.fillStyle = document.getElementById('qr-color-light').value;
        ctx.fillRect(0, 0, 360, 360);

        if (qrCanvas) {
            ctx.drawImage(qrCanvas, 30, 30, 300, 300);
        } else if (qrImg) {
            ctx.drawImage(qrImg, 30, 30, 300, 300);
        }

        const a = document.createElement('a');
        a.href = out.toDataURL('image/png');
        a.download = `QRCode_${qrTypeSel.value}.png`;
        a.click();
        showToast('HD QR Code PNG downloaded!');
    });
})();