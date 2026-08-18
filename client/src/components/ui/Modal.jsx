import React from 'react';
import { X } from 'lucide-react';

const Modal = ({ isOpen, onClose, title, children, style, maxWidth }) => {
  if (!isOpen) return null;

  const combinedMaxWidth = maxWidth || style?.maxWidth;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div 
        className="glass-panel modal-content" 
        onClick={(e) => e.stopPropagation()} 
        style={{ 
          padding: '1.75rem', 
          ...(combinedMaxWidth ? { maxWidth: combinedMaxWidth } : {}), 
          ...style 
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.85rem' }}>
          <h3 style={{ fontSize: '1.25rem', fontWeight: '800', margin: 0 }}>{title}</h3>
          <button 
            onClick={onClose}
            style={{ background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', display: 'flex', alignItems: 'center', padding: '0.25rem' }}
          >
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
};

export default Modal;
