import React from 'react';

const Skeleton = ({ className = "" }) => {
  return (
    <div className={`animate-pulse bg-theme-surface-strong rounded-xl ${className}`}></div>
  );
};

export default Skeleton;
