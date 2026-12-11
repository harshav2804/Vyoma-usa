import { useEffect, useRef, useState } from 'react';

const ASPECT_PRESETS = [
  { id: '16:9', label: '16:9 Banner', ratio: 16 / 9 },
  { id: '4:3', label: '4:3 Card', ratio: 4 / 3 },
  { id: '1:1', label: '1:1 Square', ratio: 1 },
  { id: '3:4', label: '3:4 Portrait', ratio: 3 / 4 },
  { id: 'free', label: 'Original', ratio: null },
];

export default function ImageCropModal({ file, onCancel, onConfirm, busy }) {
  const [imgEl, setImgEl] = useState(null);
  const [aspectId, setAspectId] = useState('16:9');
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0); // 0, 90, 180, 270
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);

  const dragStartRef = useRef({ x: 0, y: 0, ox: 0, oy: 0 });
  const previewCanvasRef = useRef(null);

  // Load selected file into an HTMLImageElement
  useEffect(() => {
    if (!file) return undefined;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => setImgEl(img);
    img.src = url;
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [file]);

  const activePreset = ASPECT_PRESETS.find((p) => p.id === aspectId) || ASPECT_PRESETS[0];

  const getTargetRatio = () => {
    if (activePreset.ratio) return activePreset.ratio;
    if (!imgEl) return 16 / 9;
    const isRotated = rotation % 180 !== 0;
    const w = isRotated ? imgEl.naturalHeight : imgEl.naturalWidth;
    const h = isRotated ? imgEl.naturalWidth : imgEl.naturalHeight;
    return w / Math.max(1, h);
  };

  // Draw live cropped preview on canvas
  const drawToCanvas = (canvas, maxWidth) => {
    if (!canvas || !imgEl) return;
    const ratio = getTargetRatio();
    const outW = Math.round(maxWidth);
    const outH = Math.round(maxWidth / ratio);
    canvas.width = outW;
    canvas.height = outH;

    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#E8F3FC';
    ctx.fillRect(0, 0, outW, outH);

    const rad = (rotation * Math.PI) / 180;
    const isRotated = rotation % 180 !== 0;
    const srcW = isRotated ? imgEl.naturalHeight : imgEl.naturalWidth;
    const srcH = isRotated ? imgEl.naturalWidth : imgEl.naturalHeight;

    // Cover-fit base scale so image always fills crop frame cleanly at zoom=1
    const baseScale = Math.max(outW / srcW, outH / srcH);
    const scale = baseScale * zoom;

    ctx.save();
    ctx.translate(outW / 2 + offset.x * (outW / 440), outH / 2 + offset.y * (outW / 440));
    ctx.rotate(rad);
    ctx.scale(scale, scale);
    ctx.drawImage(imgEl, -imgEl.naturalWidth / 2, -imgEl.naturalHeight / 2);
    ctx.restore();
  };

  useEffect(() => {
    drawToCanvas(previewCanvasRef.current, 440);
  });

  const handlePointerDown = (e) => {
    e.preventDefault();
    const pt = e.touches ? e.touches[0] : e;
    setDragging(true);
    dragStartRef.current = { x: pt.clientX, y: pt.clientY, ox: offset.x, oy: offset.y };
  };

  const handlePointerMove = (e) => {
    if (!dragging) return;
    const pt = e.touches ? e.touches[0] : e;
    const dx = pt.clientX - dragStartRef.current.x;
    const dy = pt.clientY - dragStartRef.current.y;
    setOffset({ x: dragStartRef.current.ox + dx, y: dragStartRef.current.oy + dy });
  };

  const handlePointerUp = () => setDragging(false);

  const handleExport = () => {
    if (!imgEl) return;
    const outCanvas = document.createElement('canvas');
    drawToCanvas(outCanvas, 1280);
    outCanvas.toBlob(
      (blob) => {
        if (!blob) return;
        const baseName = (file?.name || 'image').replace(/\.[^.]+$/, '');
        const croppedFile = new File([blob], `${baseName}-cropped.jpg`, { type: 'image/jpeg' });
        onConfirm(croppedFile);
      },
      'image/jpeg',
      0.88
    );
  };

  if (!file) return null;

  return (
    <div className="as-crop-backdrop" role="dialog" aria-modal="true" aria-label="Crop and edit image">
      <div className="as-crop-modal">
        <div className="as-crop-head">
          <div>
            <h3>Crop &amp; Edit Image</h3>
            <p>Choose an aspect ratio, drag to reposition, zoom, or rotate before uploading.</p>
          </div>
          <button type="button" className="as-crop-close" onClick={onCancel} aria-label="Close cropper">
            ×
          </button>
        </div>

        <div className="as-crop-presets" role="group" aria-label="Aspect ratio presets">
          {ASPECT_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              className={aspectId === p.id ? 'is-active' : ''}
              onClick={() => {
                setAspectId(p.id);
                setOffset({ x: 0, y: 0 });
              }}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div
          className={`as-crop-stage${dragging ? ' is-dragging' : ''}`}
          onMouseDown={handlePointerDown}
          onMouseMove={handlePointerMove}
          onMouseUp={handlePointerUp}
          onMouseLeave={handlePointerUp}
          onTouchStart={handlePointerDown}
          onTouchMove={handlePointerMove}
          onTouchEnd={handlePointerUp}
        >
          <canvas ref={previewCanvasRef} className="as-crop-canvas" />
          <span className="as-crop-hint">Drag image to adjust framing</span>
        </div>

        <div className="as-crop-controls">
          <label className="as-crop-slider">
            <span>Zoom ({zoom.toFixed(1)}×)</span>
            <input
              type="range"
              min="1"
              max="3"
              step="0.05"
              value={zoom}
              onChange={(e) => setZoom(Number(e.target.value))}
            />
          </label>
          <div className="as-row-actions">
            <button
              type="button"
              className="as-btn as-btn--soft"
              onClick={() => setRotation((r) => (r + 270) % 360)}
            >
              Rotate Left
            </button>
            <button
              type="button"
              className="as-btn as-btn--soft"
              onClick={() => setRotation((r) => (r + 90) % 360)}
            >
              Rotate Right
            </button>
            <button
              type="button"
              className="as-btn as-btn--ghost"
              onClick={() => {
                setZoom(1);
                setRotation(0);
                setOffset({ x: 0, y: 0 });
              }}
            >
              Reset
            </button>
          </div>
        </div>

        <div className="as-crop-foot">
          <button type="button" className="as-btn as-btn--ghost" onClick={onCancel} disabled={busy}>
            Cancel
          </button>
          <div className="as-row-actions">
            <button
              type="button"
              className="as-btn as-btn--soft"
              onClick={() => onConfirm(file)}
              disabled={busy}
            >
              Upload Original
            </button>
            <button type="button" className="as-btn as-btn--primary" onClick={handleExport} disabled={busy || !imgEl}>
              {busy ? 'Uploading to MongoDB…' : 'Crop & Upload'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

