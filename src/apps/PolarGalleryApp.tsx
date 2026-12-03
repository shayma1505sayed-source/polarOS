import React, { useEffect, useState } from 'react';
import {
  Check,
  Download,
  FolderDown,
  Image as ImageIcon,
  Mail,
  Palette,
  RotateCw,
  Sliders,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import { useOS } from '../context/OSContext';
import { GalleryPhoto } from '../types/os';

export const PolarGalleryApp: React.FC<{ payload?: Record<string, unknown> }> = ({ payload }) => {
  const { photos, addPhoto, deletePhoto, updatePreferences, pushNotification, createFile, openApp } =
    useOS();
  const [selected, setSelected] = useState<GalleryPhoto | null>(null);

  useEffect(() => {
    if (typeof payload?.photoSrc === 'string' && payload.photoSrc) {
      const existing = photos.find((p) => p.src === payload.photoSrc);
      if (existing) {
        setSelected(existing);
      } else {
        const imported = addPhoto({
          title: typeof payload.photoTitle === 'string' ? payload.photoTitle : 'Imported Photo',
          src: payload.photoSrc,
          source: 'upload',
        });
        setSelected(imported);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [payload?.photoSrc, payload?._ts]);

  // Studio / Generator drawer
  const [studioTab, setStudioTab] = useState<'none' | 'canvas' | 'ai'>('none');
  const [prompt, setPrompt] = useState('');
  const [imageSize, setImageSize] = useState<'1K' | '2K' | '4K'>('1K');
  const [aspectRatio, setAspectRatio] = useState<'1:1' | '16:9' | '4:3' | '3:4'>('1:1');
  const [generating, setGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Procedural Polar Canvas Art parameters (100% free & local)
  const [artTheme, setArtTheme] = useState<'aurora' | 'glacier' | 'crystal'>('aurora');

  // Photo Editor controls
  const [editing, setEditing] = useState(false);
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [saturate, setSaturate] = useState(100);
  const [rotation, setRotation] = useState(0);

  const resetEdits = () => {
    setBrightness(100);
    setContrast(100);
    setSaturate(100);
    setRotation(0);
  };

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const photo = addPhoto({
        title: file.name.replace(/\.[^.]+$/, ''),
        src: String(reader.result || ''),
        source: 'upload',
      });
      setSelected(photo);
      resetEdits();
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const saveEditedCopy = () => {
    if (!selected) return;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const swap = rotation % 180 !== 0;
      canvas.width = swap ? img.height : img.width;
      canvas.height = swap ? img.width : img.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.filter = `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturate}%)`;
      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate((rotation * Math.PI) / 180);
      ctx.drawImage(img, -img.width / 2, -img.height / 2);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
      const copy = addPhoto({
        title: `${selected.title} (Edited)`,
        src: dataUrl,
        source: 'upload',
        resolution: `${canvas.width}x${canvas.height}`,
      });
      setSelected(copy);
      setEditing(false);
      resetEdits();
      pushNotification('gallery', 'Edited Photo Saved', `Saved "${copy.title}" to POLAR Gallery.`);
    };
    img.src = selected.src;
  };

  const generatePolarCanvasArt = () => {
    const canvas = document.createElement('canvas');
    const dims = imageSize === '4K' ? [2560, 1440] : imageSize === '2K' ? [1920, 1080] : [1280, 720];
    canvas.width = dims[0];
    canvas.height = dims[1];
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
    if (artTheme === 'aurora') {
      grad.addColorStop(0, '#020617');
      grad.addColorStop(0.5, '#0c4a6e');
      grad.addColorStop(1, '#1e293b');
    } else if (artTheme === 'glacier') {
      grad.addColorStop(0, '#f8fafc');
      grad.addColorStop(0.5, '#bae6fd');
      grad.addColorStop(1, '#38bdf8');
    } else {
      grad.addColorStop(0, '#e2e8f0');
      grad.addColorStop(0.5, '#f1f5f9');
      grad.addColorStop(1, '#94a3b8');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Layered crystalline ribbons
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      const yBase = canvas.height * (0.25 + i * 0.11);
      ctx.moveTo(0, yBase);
      for (let x = 0; x <= canvas.width; x += 80) {
        const y =
          yBase +
          Math.sin(x * 0.004 + i * 1.1) * 90 +
          Math.cos(x * 0.009 - i) * 45;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(canvas.width, canvas.height);
      ctx.lineTo(0, canvas.height);
      ctx.closePath();
      ctx.fillStyle =
        artTheme === 'aurora'
          ? `rgba(125, 211, 252, ${0.07 + i * 0.03})`
          : `rgba(255, 255, 255, ${0.14 + i * 0.05})`;
      ctx.fill();
    }

    const src = canvas.toDataURL('image/jpeg', 0.92);
    const created = addPhoto({
      title: `Polar ${artTheme.charAt(0).toUpperCase() + artTheme.slice(1)} Art`,
      src,
      source: 'built-in',
      resolution: imageSize,
    });
    setSelected(created);
    setStudioTab('none');
    pushNotification('gallery', 'Polar Canvas Rendered', `Generated ${imageSize} wallpaper artwork.`);
  };

  const generateAiImage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim() || generating) return;
    setGenerating(true);
    setErrorMsg('');
    try {
      const res = await fetch('/api/ai/image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: prompt.trim(),
          imageSize,
          aspectRatio,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Image generation failed.');

      const created = addPhoto({
        title: prompt.trim().slice(0, 32),
        src: data.imageDataUrl,
        source: 'ai-studio',
        resolution: imageSize,
      });
      setSelected(created);
      setStudioTab('none');
      setPrompt('');
      pushNotification('gallery', 'AI Artwork Created', `Saved ${imageSize} image to POLAR Gallery.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Image generation failed.');
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="h-full flex flex-col bg-white/75 dark:bg-slate-950/75">
      {/* Toolbar */}
      <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ImageIcon className="w-4 h-4 text-sky-500" />
          <span className="text-xs font-semibold">{photos.length} Photos</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-medium flex items-center gap-1.5 cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            <span>Import</span>
            <input type="file" accept="image/*" onChange={handleUpload} className="hidden" />
          </label>
          <button
            type="button"
            onClick={() => setStudioTab((v) => (v === 'canvas' ? 'none' : 'canvas'))}
            className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
          >
            <Palette className="w-3.5 h-3.5 text-sky-500" />
            <span>Polar Art Studio</span>
          </button>
          <button
            type="button"
            onClick={() => setStudioTab((v) => (v === 'ai' ? 'none' : 'ai'))}
            className="px-3 py-1.5 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Wand2 className="w-3.5 h-3.5" />
            <span>AI Image Studio</span>
          </button>
        </div>
      </div>

      {/* Polar Canvas Procedural Art Studio (100% Free & Local) */}
      {studioTab === 'canvas' && (
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 bg-sky-50/75 dark:bg-slate-900/90 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold">Polar Procedural Wallpaper:</span>
            <select
              value={artTheme}
              onChange={(e) => setArtTheme(e.target.value as typeof artTheme)}
              className="px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
            >
              <option value="aurora">Midnight Aurora</option>
              <option value="glacier">Ice Glacier</option>
              <option value="crystal">Brushed Silver</option>
            </select>
            <select
              value={imageSize}
              onChange={(e) => setImageSize(e.target.value as '1K' | '2K' | '4K')}
              className="px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono"
            >
              <option value="1K">1K HD</option>
              <option value="2K">2K QHD</option>
              <option value="4K">4K UHD</option>
            </select>
          </div>
          <button
            type="button"
            onClick={generatePolarCanvasArt}
            className="px-4 py-1.5 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-xs font-semibold cursor-pointer"
          >
            Render Artwork
          </button>
        </div>
      )}

      {/* Gemini Pro AI Image Studio (Paid Key) */}
      {studioTab === 'ai' && (
        <form
          onSubmit={generateAiImage}
          className="p-4 border-b border-slate-200 dark:border-slate-800 bg-sky-50/75 dark:bg-slate-900/90 space-y-3"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-sky-500" />
              <span className="text-xs font-semibold">
                Gemini Pro Image Studio (Requires Paid Gemini API Key)
              </span>
            </div>
            <button
              type="button"
              onClick={() => setStudioTab('none')}
              className="text-slate-400 hover:text-slate-800 dark:hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Describe the image to create..."
              className="flex-1 px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:ring-2 focus:ring-sky-400"
            />
            <select
              value={imageSize}
              onChange={(e) => setImageSize(e.target.value as '1K' | '2K' | '4K')}
              className="px-2.5 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono"
            >
              <option value="1K">1K</option>
              <option value="2K">2K</option>
              <option value="4K">4K</option>
            </select>
            <select
              value={aspectRatio}
              onChange={(e) => setAspectRatio(e.target.value as typeof aspectRatio)}
              className="px-2.5 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono"
            >
              <option value="1:1">1:1</option>
              <option value="16:9">16:9</option>
              <option value="4:3">4:3</option>
              <option value="3:4">3:4</option>
            </select>
            <button
              type="submit"
              disabled={generating || !prompt.trim()}
              className="px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
            >
              {generating ? 'Generating...' : 'Generate'}
            </button>
          </div>
          {errorMsg && (
            <div className="text-xs text-rose-600 dark:text-rose-300">{errorMsg}</div>
          )}
        </form>
      )}

      {/* Grid or Lightbox + Built-In Editor */}
      <div className="flex-1 overflow-y-auto p-4">
        {selected ? (
          <div className="h-full flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold">{selected.title}</h3>
                <p className="text-[11px] text-slate-400">
                  {selected.source} {selected.resolution ? `· ${selected.resolution}` : ''}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setEditing((e) => !e)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1.5 cursor-pointer ${
                    editing
                      ? 'bg-sky-500 text-white'
                      : 'bg-slate-200 dark:bg-slate-800'
                  }`}
                >
                  <Sliders className="w-3.5 h-3.5" />
                  <span>Edit Photo</span>
                </button>
                <a
                  href={selected.src}
                  download={`${selected.title}.jpg`}
                  className="p-1.5 rounded-xl bg-slate-200 dark:bg-slate-800 cursor-pointer"
                  title="Download"
                >
                  <Download className="w-4 h-4" />
                </a>
                <button
                  type="button"
                  onClick={() => {
                    createFile('pictures', `${selected.title}.jpg`, selected.src, 'image/jpeg');
                    pushNotification('files', 'Saved to Pictures', `"${selected.title}.jpg" saved to POLAR Files.`);
                  }}
                  className="p-1.5 rounded-xl bg-slate-200 dark:bg-slate-800 cursor-pointer"
                  title="Save to POLAR Files"
                >
                  <FolderDown className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    openApp('mail', {
                      subject: `Photo: ${selected.title}`,
                      body: `Shared from POLAR Gallery (${selected.title}${selected.resolution ? ` · ${selected.resolution}` : ''}).`,
                    })
                  }
                  className="p-1.5 rounded-xl bg-slate-200 dark:bg-slate-800 cursor-pointer"
                  title="Share via POLAR Mail"
                >
                  <Mail className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    updatePreferences({ customWallpaperUrl: selected.src });
                    pushNotification(
                      'settings',
                      'Wallpaper Updated',
                      `"${selected.title}" set as desktop wallpaper.`
                    );
                  }}
                  className="px-3 py-1.5 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Set Wallpaper</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    deletePhoto(selected.id);
                    setSelected(null);
                  }}
                  className="p-1.5 rounded-xl hover:bg-rose-500/10 text-rose-500 cursor-pointer"
                  title="Delete Photo"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelected(null);
                    setEditing(false);
                    resetEdits();
                  }}
                  className="px-3 py-1.5 rounded-xl bg-slate-200 dark:bg-slate-800 text-xs font-medium cursor-pointer"
                >
                  Back
                </button>
              </div>
            </div>

            {editing && (
              <div className="p-3 rounded-2xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-4 text-xs">
                <label className="flex items-center gap-2">
                  <span>Bright</span>
                  <input
                    type="range"
                    min={50}
                    max={150}
                    value={brightness}
                    onChange={(e) => setBrightness(Number(e.target.value))}
                    className="w-20 accent-sky-500"
                  />
                </label>
                <label className="flex items-center gap-2">
                  <span>Contrast</span>
                  <input
                    type="range"
                    min={50}
                    max={150}
                    value={contrast}
                    onChange={(e) => setContrast(Number(e.target.value))}
                    className="w-20 accent-sky-500"
                  />
                </label>
                <label className="flex items-center gap-2">
                  <span>Color</span>
                  <input
                    type="range"
                    min={0}
                    max={180}
                    value={saturate}
                    onChange={(e) => setSaturate(Number(e.target.value))}
                    className="w-20 accent-sky-500"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => setRotation((r) => (r + 90) % 360)}
                  className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 flex items-center gap-1 cursor-pointer"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                  <span>Rotate</span>
                </button>
                <button
                  type="button"
                  onClick={saveEditedCopy}
                  className="px-3 py-1 rounded-lg bg-sky-500 text-white font-semibold cursor-pointer ml-auto"
                >
                  Save Copy
                </button>
              </div>
            )}

            <div className="flex-1 min-h-0 rounded-2xl overflow-hidden bg-slate-900/90 flex items-center justify-center p-2">
              <img
                src={selected.src}
                alt={selected.title}
                referrerPolicy="no-referrer"
                className="max-h-full max-w-full object-contain rounded-xl transition-all"
                style={{
                  filter: `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturate}%)`,
                  transform: `rotate(${rotation}deg)`,
                }}
              />
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {photos.map((photo) => (
              <button
                key={photo.id}
                type="button"
                onClick={() => {
                  setSelected(photo);
                  resetEdits();
                }}
                className="group rounded-2xl overflow-hidden bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-sky-400 text-left transition-all cursor-pointer"
              >
                <div className="aspect-[4/3] overflow-hidden bg-slate-200 dark:bg-slate-800">
                  <img
                    src={photo.src}
                    alt={photo.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                </div>
                <div className="p-2.5">
                  <div className="text-xs font-medium truncate">{photo.title}</div>
                  <div className="text-[10px] text-slate-400">
                    {photo.source} {photo.resolution ? `· ${photo.resolution}` : ''}
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
