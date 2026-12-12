import React, { useState } from 'react';
import { X, Monitor, Gamepad2, Volume2, RotateCcw } from 'lucide-react';
import {
  GraphicsQuality,
  InputDeviceMode,
  InputSettings,
  KeyBindings,
  TouchLayoutMode,
} from '../game/types';

interface OptionsModalProps {
  isOpen: boolean;
  onClose: () => void;
  quality: GraphicsQuality;
  onChangeQuality: (q: GraphicsQuality) => void;
  inputSettings: InputSettings;
  onChangeInputSettings: (next: InputSettings) => void;
  muted: boolean;
  onToggleMuted: (m: boolean) => void;
  speechEnabled: boolean;
  onToggleSpeech: (s: boolean) => void;
}

const DEFAULT_KEYBINDINGS: KeyBindings = {
  throttle: 'KeyW',
  brake: 'KeyS',
  steerLeft: 'KeyA',
  steerRight: 'KeyD',
  handbrake: 'Space',
  shiftUp: 'KeyE',
  shiftDown: 'KeyQ',
  camera: 'KeyC',
  resetCar: 'KeyR',
};

const KEY_LABELS: { field: keyof KeyBindings; label: string }[] = [
  { field: 'throttle', label: 'Acelerar' },
  { field: 'brake', label: 'Frenar / Reversa' },
  { field: 'steerLeft', label: 'Girar Izquierda' },
  { field: 'steerRight', label: 'Girar Derecha' },
  { field: 'handbrake', label: 'Freno de Mano' },
  { field: 'shiftUp', label: 'Subir Marcha' },
  { field: 'shiftDown', label: 'Bajar Marcha' },
  { field: 'camera', label: 'Cambiar Cámara' },
  { field: 'resetCar', label: 'Recuperar Coche' },
];

export const OptionsModal: React.FC<OptionsModalProps> = ({
  isOpen,
  onClose,
  quality,
  onChangeQuality,
  inputSettings,
  onChangeInputSettings,
  muted,
  onToggleMuted,
  speechEnabled,
  onToggleSpeech,
}) => {
  const [tab, setTab] = useState<'graphics' | 'controls' | 'audio'>('controls');
  const [listeningKey, setListeningKey] = useState<keyof KeyBindings | null>(null);

  if (!isOpen) return null;

  const handleCaptureKey = (field: keyof KeyBindings) => {
    setListeningKey(field);
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      onChangeInputSettings({
        ...inputSettings,
        keyBindings: {
          ...inputSettings.keyBindings,
          [field]: e.code,
        },
      });
      setListeningKey(null);
      window.removeEventListener('keydown', onKey, true);
    };
    window.addEventListener('keydown', onKey, true);
  };

  const formatKeyCode = (code: string) =>
    code.replace('Key', '').replace('Arrow', 'Flecha ').replace('Space', 'Espacio');

  const inputModes: { id: InputDeviceMode; label: string }[] = [
    { id: 'auto', label: 'Detección Auto' },
    { id: 'keyboard', label: 'Teclado' },
    { id: 'gamepad', label: 'Mando / Gamepad' },
    { id: 'wheel', label: 'Volante 900°' },
    { id: 'touch', label: 'Táctil Móvil' },
  ];

  const touchLayouts: { id: TouchLayoutMode; label: string }[] = [
    { id: 'buttons', label: 'Botones Táctiles' },
    { id: 'wheel', label: 'Volante Virtual' },
    { id: 'gyro', label: 'Giroscopio' },
  ];

  const qualities: GraphicsQuality[] = ['Ultra', 'High', 'Medium', 'Low'];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-2xl rounded-xl border border-white/15 bg-[#0F131A] text-slate-100 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
          <div>
            <h2 className="font-display text-xl font-bold tracking-tight text-white">
              Configuración del Simulador
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Gráficos adaptativos · Capa universal de controles · Audio y Copiloto
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            aria-label="Cerrar opciones"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Section Tabs */}
        <div className="flex items-center gap-2 px-6 py-3 border-b border-white/10 bg-[#0A0D12]">
          <button
            onClick={() => setTab('controls')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'controls' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:bg-white/5'
            }`}
          >
            <Gamepad2 className="w-4 h-4" />
            Controles y Volante
          </button>
          <button
            onClick={() => setTab('graphics')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'graphics' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:bg-white/5'
            }`}
          >
            <Monitor className="w-4 h-4" />
            Pipeline Gráfico
          </button>
          <button
            onClick={() => setTab('audio')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'audio' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:bg-white/5'
            }`}
          >
            <Volume2 className="w-4 h-4" />
            Audio y Copiloto
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto rally-scroll space-y-6">
          {tab === 'graphics' && (
            <div className="space-y-5">
              <div>
                <label className="block text-sm font-semibold text-white mb-2">
                  Nivel de Calidad Gráfica Adaptativa
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {qualities.map((q) => (
                    <button
                      key={q}
                      onClick={() => onChangeQuality(q)}
                      className={`px-4 py-3 rounded-lg border text-sm font-semibold transition-colors cursor-pointer ${
                        quality === q
                          ? 'bg-amber-500/20 border-amber-500 text-amber-400'
                          : 'bg-[#161B24] border-white/10 text-slate-300 hover:border-white/25'
                      }`}
                    >
                      {q === 'Low' ? 'Low / Móvil' : q}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-lg border border-white/10 bg-[#141922] p-4 text-xs text-slate-300 space-y-1.5">
                <div className="font-semibold text-white">Detalles del perfil activo ({quality})</div>
                <div>
                  Resolución de sombras:{' '}
                  <span className="font-mono-tabular text-amber-400">
                    {quality === 'Ultra' ? '2048px' : quality === 'High' ? '1024px' : quality === 'Medium' ? '512px' : 'Desactivadas'}
                  </span>
                </div>
                <div>
                  Densidad de vegetación instanciada:{' '}
                  <span className="font-mono-tabular text-amber-400">
                    {quality === 'Ultra' ? '1100' : quality === 'High' ? '750' : quality === 'Medium' ? '420' : '180'} árboles
                  </span>
                </div>
                <div>
                  Partículas volumétricas (polvo / barro / nieve):{' '}
                  <span className="font-mono-tabular text-amber-400">
                    {quality === 'Ultra' ? '320' : quality === 'High' ? '220' : quality === 'Medium' ? '120' : '50'} sprites
                  </span>
                </div>
              </div>
            </div>
          )}

          {tab === 'controls' && (
            <div className="space-y-6">
              {/* Input Device Selector */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-sm font-semibold text-white">Dispositivo de Entrada</label>
                  <span className="text-xs text-slate-400">
                    Detectado ahora: <strong className="text-amber-400 uppercase">{inputSettings.detectedDevice}</strong>
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {inputModes.map((m) => (
                    <button
                      key={m.id}
                      onClick={() => onChangeInputSettings({ ...inputSettings, mode: m.id })}
                      className={`px-3 py-2.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                        inputSettings.mode === m.id
                          ? 'bg-amber-500/20 border-amber-500 text-amber-400'
                          : 'bg-[#161B24] border-white/10 text-slate-300 hover:border-white/25'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Gearbox + Rumble */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="flex items-center justify-between rounded-lg border border-white/10 bg-[#141922] px-4 py-3">
                  <div>
                    <div className="text-sm font-medium text-white">Caja de Cambios</div>
                    <div className="text-xs text-slate-400">Automática o Secuencial (Q / E)</div>
                  </div>
                  <button
                    onClick={() =>
                      onChangeInputSettings({
                        ...inputSettings,
                        autoTransmission: !inputSettings.autoTransmission,
                      })
                    }
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                      inputSettings.autoTransmission
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-slate-700 text-white'
                    }`}
                  >
                    {inputSettings.autoTransmission ? 'Automática' : 'Secuencial'}
                  </button>
                </div>

                <div className="flex items-center justify-between rounded-lg border border-white/10 bg-[#141922] px-4 py-3">
                  <div>
                    <div className="text-sm font-medium text-white">Vibración Háptica (Rumble)</div>
                    <div className="text-xs text-slate-400">Feedback según superficie</div>
                  </div>
                  <button
                    onClick={() =>
                      onChangeInputSettings({
                        ...inputSettings,
                        rumbleEnabled: !inputSettings.rumbleEnabled,
                      })
                    }
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                      inputSettings.rumbleEnabled
                        ? 'bg-emerald-500 text-slate-950'
                        : 'bg-slate-700 text-slate-300'
                    }`}
                  >
                    {inputSettings.rumbleEnabled ? 'Activo' : 'Desactivado'}
                  </button>
                </div>
              </div>

              {/* Touch Layout Selector */}
              <div>
                <label className="block text-sm font-semibold text-white mb-2">
                  Modo de Interfaz Táctil (Móvil / Tablet)
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {touchLayouts.map((tl) => (
                    <button
                      key={tl.id}
                      onClick={() => onChangeInputSettings({ ...inputSettings, touchLayout: tl.id })}
                      className={`px-3 py-2.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                        inputSettings.touchLayout === tl.id
                          ? 'bg-amber-500/20 border-amber-500 text-amber-400'
                          : 'bg-[#161B24] border-white/10 text-slate-300 hover:border-white/25'
                      }`}
                    >
                      {tl.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* SimRacing Wheel Sliders */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-lg border border-white/10 bg-[#141922] p-4">
                <div>
                  <div className="flex justify-between text-xs mb-1.5">
                    <span className="text-slate-300">Ángulo de Volante (SimRacing)</span>
                    <span className="font-mono-tabular text-amber-400">{inputSettings.wheelMaxAngleDeg}°</span>
                  </div>
                  <input
                    type="range"
                    min={270}
                    max={900}
                    step={90}
                    value={inputSettings.wheelMaxAngleDeg}
                    onChange={(e) =>
                      onChangeInputSettings({
                        ...inputSettings,
                        wheelMaxAngleDeg: Number(e.target.value),
                      })
                    }
                    className="w-full accent-amber-500"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-xs mb-1.5">
                    <span className="text-slate-300">Fuerza Force Feedback (FFB)</span>
                    <span className="font-mono-tabular text-amber-400">
                      {Math.round(inputSettings.ffbStrength * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.1}
                    max={1.0}
                    step={0.05}
                    value={inputSettings.ffbStrength}
                    onChange={(e) =>
                      onChangeInputSettings({
                        ...inputSettings,
                        ffbStrength: Number(e.target.value),
                      })
                    }
                    className="w-full accent-amber-500"
                  />
                </div>
              </div>

              {/* Keyboard Bindings */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-semibold text-white">Asignación de Teclado</span>
                  <button
                    onClick={() =>
                      onChangeInputSettings({ ...inputSettings, keyBindings: DEFAULT_KEYBINDINGS })
                    }
                    className="flex items-center gap-1.5 text-xs text-slate-400 hover:text-white cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Restaurar
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {KEY_LABELS.map(({ field, label }) => {
                    const isListening = listeningKey === field;
                    return (
                      <div
                        key={field}
                        className="flex items-center justify-between rounded-lg border border-white/10 bg-[#141922] px-3 py-2 text-xs"
                      >
                        <span className="text-slate-300">{label}</span>
                        <button
                          onClick={() => handleCaptureKey(field)}
                          className={`px-2.5 py-1 rounded font-mono-tabular font-semibold cursor-pointer ${
                            isListening
                              ? 'bg-amber-500 text-slate-950'
                              : 'bg-slate-800 text-slate-100 hover:bg-slate-700'
                          }`}
                        >
                          {isListening ? 'Pulsa tecla...' : formatKeyCode(inputSettings.keyBindings[field])}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {tab === 'audio' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between rounded-lg border border-white/10 bg-[#141922] px-4 py-3.5">
                <div>
                  <div className="text-sm font-medium text-white">Motor de Audio Procedural WebGL</div>
                  <div className="text-xs text-slate-400">
                    Motor turbo, válvula de descarga, grava/nieve e impactos
                  </div>
                </div>
                <button
                  onClick={() => onToggleMuted(!muted)}
                  className={`px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                    !muted ? 'bg-amber-500 text-slate-950' : 'bg-slate-700 text-slate-300'
                  }`}
                >
                  {!muted ? 'Sonido Activo' : 'Silenciado'}
                </button>
              </div>

              <div className="flex items-center justify-between rounded-lg border border-white/10 bg-[#141922] px-4 py-3.5">
                <div>
                  <div className="text-sm font-medium text-white">Voz del Copiloto (Pacenotes)</div>
                  <div className="text-xs text-slate-400">
                    Dictado dinámico de notas en español según velocidad
                  </div>
                </div>
                <button
                  onClick={() => onToggleSpeech(!speechEnabled)}
                  className={`px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                    speechEnabled ? 'bg-emerald-500 text-slate-950' : 'bg-slate-700 text-slate-300'
                  }`}
                >
                  {speechEnabled ? 'Activada' : 'Solo Visual'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
