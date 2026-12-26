import { Crosshair, Maximize, Minimize } from 'lucide-react';
import { MapExportMenu } from '@/components/shared/MapExportMenu';
import type { MapExportFormat } from '@/lib/map-export';

export function TerritoryMapControls({ names, level, goLevel, zoom, recentre, recentreLabel, fullScreen, onToggleFullScreen, onExport, exportLabel }: {
  onExport?: (format: MapExportFormat) => Promise<void>;
  exportLabel?: string;
  names: readonly string[];
  level: number;
  goLevel: (index: number) => void;
  zoom: (factor: number) => void;
  recentre: () => void;
  recentreLabel: string;
  fullScreen?: boolean;
  onToggleFullScreen?: () => void;
}) {
  return (
    <>
      <div className="noesis-territory__levels" role="group" aria-label="Zoom to a reading distance">
        {names.map((name, index) => (
          <button key={name} type="button" aria-current={level === index} onClick={() => goLevel(index)}><i />{name}</button>
        ))}
      </div>
      <div className="noesis-territory__zoom" role="group" aria-label="Map controls">
        <button type="button" aria-label="Zoom out" onClick={() => zoom(0.7)}>−</button>
        <button type="button" aria-label="Zoom in" onClick={() => zoom(1.4)}>+</button>
        <button type="button" className="grid place-items-center" aria-label={recentreLabel} onClick={recentre}>
          <Crosshair size={16} aria-hidden="true" />
        </button>
        {onExport && <MapExportMenu onExport={onExport} label={exportLabel} className="grid place-items-center" />}
        {onToggleFullScreen && <button type="button" className="grid place-items-center" aria-label={fullScreen ? 'Exit full screen map' : 'Open full screen map'} aria-pressed={!!fullScreen} onClick={onToggleFullScreen}>
          {fullScreen ? <Minimize size={16} aria-hidden="true" /> : <Maximize size={16} aria-hidden="true" />}
        </button>}
      </div>
    </>
  );
}
