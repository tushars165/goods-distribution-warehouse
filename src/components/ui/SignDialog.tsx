'use client';

import { type ReactNode, useEffect, useState } from 'react';
import SignaturePad from './SignaturePad';

/** A modal that collects a name and a drawn signature, e.g. supervisor check or driver loading. */
export default function SignDialog({
  open,
  title,
  intro,
  defaultName,
  confirmLabel,
  onClose,
  onSign,
  children,
}: {
  open: boolean;
  title: string;
  intro?: ReactNode;
  defaultName: string;
  confirmLabel: string;
  onClose: () => void;
  onSign: (name: string, image: string) => void;
  children?: ReactNode;
}) {
  const [name, setName] = useState(defaultName);
  const [image, setImage] = useState('');
  useEffect(() => {
    if (open) {
      setName(defaultName);
      setImage('');
    }
  }, [open, defaultName]);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <form
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim() && image) onSign(name.trim(), image);
        }}
      >
        <div className="grab" aria-hidden />
        <h3 style={{ fontSize: '1.3rem' }}>{title}</h3>
        {intro && <div className="small muted">{intro}</div>}
        {children}
        <label className="pl2-field">
          <span>Name</span>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} required />
        </label>
        <SignaturePad onChange={setImage} label={`Signature of ${name}`} />
        <div className="row" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="btn touch ghost" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn touch primary" disabled={!image || !name.trim()}>{confirmLabel}</button>
        </div>
      </form>
    </div>
  );
}
