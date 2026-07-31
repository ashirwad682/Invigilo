import React from 'react';

const StatCard = ({ title, value, icon: Icon, color = 'var(--primary)' }) => {
  return (
    <div className="glass-panel stat-card">
      <div className="stat-icon-wrapper" style={{ background: `${color}18`, color }}>
        {Icon && <Icon size={24} />}
      </div>
      <div>
        <div className="stat-val" style={{ color: '#0f172a' }}>{value !== undefined ? value : '0'}</div>
        <div className="stat-label" style={{ color: '#475569' }}>{title}</div>
      </div>
    </div>
  );
};

export default StatCard;
