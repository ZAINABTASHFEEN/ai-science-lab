import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';
import type { LabLanguage, SimulationSnapshot } from '../../types/lab';
import { pickLabel } from '../BilingualText';

interface SimulationStageProps {
  experimentId: string;
  language: LabLanguage;
  onSnapshotChange: (snapshot: SimulationSnapshot) => void;
}

const PLANET_GRAVITY: Record<string, { label: string; labelUr: string; g: number }> = {
  earth: { label: 'Earth', labelUr: 'زمین', g: 9.81 },
  moon: { label: 'Moon', labelUr: 'چاند', g: 1.62 },
  mars: { label: 'Mars', labelUr: 'مریخ', g: 3.71 },
};

const PH_SAMPLES = [
  { id: 'hcl', name: 'Hydrochloric Acid (0.1M)', nameUr: 'ہائیڈروکلورک ایسڈ', basePh: 1.2, color: '#ef4444' },
  { id: 'lemon', name: 'Lemon Juice', nameUr: 'لیموں کا رس', basePh: 2.4, color: '#f97316' },
  { id: 'vinegar', name: 'Vinegar', nameUr: 'سرکہ', basePh: 3.1, color: '#f59e0b' },
  { id: 'water', name: 'Pure Distilled Water', nameUr: 'خالص پانی', basePh: 7.0, color: '#10b981' },
  { id: 'baking', name: 'Baking Soda Solution', nameUr: 'میٹھا سوڈا', basePh: 8.6, color: '#06b6d4' },
  { id: 'ammonia', name: 'Household Ammonia', nameUr: 'امونیا محلول', basePh: 11.4, color: '#3b82f6' },
  { id: 'naoh', name: 'Sodium Hydroxide (0.1M)', nameUr: 'سوڈیم ہائیڈرو آکسائیڈ', basePh: 13.0, color: '#7c3aed' },
];

const CELL_ORGANELLES = [
  {
    id: 'nucleus',
    name: 'Nucleus',
    nameUr: 'نیوکلیئس (مرکزہ)',
    plantOnly: false,
    role: 'Stores DNA genetic blueprints and coordinates cell growth, metabolism, and division.',
    roleUr: 'یہ خلیے کا کنٹرول سینٹر ہے جو ڈی این اے محفوظ رکھتا اور خلیے کی تقسیم کو کنٹرول کرتا ہے۔',
  },
  {
    id: 'mitochondria',
    name: 'Mitochondria',
    nameUr: 'مائٹوکونڈریا',
    plantOnly: false,
    role: 'Powerhouse of the cell; converts glucose and oxygen into usable ATP energy.',
    roleUr: 'خلیے کا پاور ہاؤس؛ یہ گلوکوز اور آکسیجن سے توانائی (ATP) پیدا کرتا ہے۔',
  },
  {
    id: 'chloroplast',
    name: 'Chloroplast',
    nameUr: 'کلوروپلاسٹ',
    plantOnly: true,
    role: 'Contains chlorophyll pigment to capture sunlight and produce glucose via photosynthesis.',
    roleUr: 'اس میں کلوروفل ہوتا ہے جو سورج کی روشنی سے خوراک (گلوکوز) بناتا ہے۔',
  },
  {
    id: 'cellwall',
    name: 'Cell Wall',
    nameUr: 'سیل وال (خلیاتی دیوار)',
    plantOnly: true,
    role: 'Rigid cellulose layer providing mechanical strength, shape, and osmotic protection.',
    roleUr: 'سیلولوز کی بنی مضبوط دیوار جو پودے کے خلیے کو شکل اور تحفظ دیتی ہے۔',
  },
  {
    id: 'vacuole',
    name: 'Central Vacuole',
    nameUr: 'مرکزی ویکیول',
    plantOnly: false,
    role: 'Stores water, salts, and nutrients; very large in plant cells to maintain turgor pressure.',
    roleUr: 'پانی اور غذائی اجزاء ذخیرہ کرتا ہے؛ پودوں میں بہت بڑا ہوتا ہے تاکہ تنا سیدھا رہے۔',
  },
  {
    id: 'ribosome',
    name: 'Ribosomes & ER',
    nameUr: 'رائبوسومز اور اینڈوپلازمک ریٹیکولم',
    plantOnly: false,
    role: 'Translates mRNA instructions into structural proteins and enzymes.',
    roleUr: 'جینیاتی ہدایات کے مطابق خلیے کے لیے ضروری پروٹین اور انزائمز بناتا ہے۔',
  },
];

const DIGESTIVE_STAGES = [
  {
    id: 'mouth',
    name: 'Mouth & Salivary Glands',
    nameUr: 'منہ اور لعاب کے غدود',
    ph: '6.8 (Nearly Neutral)',
    enzyme: 'Salivary Amylase',
    enzymeUr: 'سلائیوری امائلیز',
    action: 'Teeth mechanically chew food while amylase begins breaking starch into maltose.',
    actionUr: 'دانت خوراک چباتے ہیں اور امائلیز نشاستے کو مالٹوز میں توڑنے کا آغاز کرتا ہے۔',
  },
  {
    id: 'esophagus',
    name: 'Esophagus',
    nameUr: 'خوراک کی نالی (ایسوفیگس)',
    ph: '7.0 (Neutral)',
    enzyme: 'Mucus Lubrication (Peristalsis)',
    enzymeUr: 'پیریسٹالسس حرکت',
    action: 'Wave-like smooth muscle contractions push the food bolus down into the stomach.',
    actionUr: 'پٹھوں کی لہر دار حرکت خوراک کے لقمے کو معدے تک پہنچاتی ہے۔',
  },
  {
    id: 'stomach',
    name: 'Stomach',
    nameUr: 'معدہ',
    ph: '1.8 (Strongly Acidic)',
    enzyme: 'Pepsin + HCl',
    enzymeUr: 'پیپسن اور ہائیڈروکلورک ایسڈ',
    action: 'Hydrochloric acid kills microbes and activates pepsin to digest proteins into peptides.',
    actionUr: 'معدے کا تیزاب جراثیم ختم کرتا ہے اور پیپسن پروٹین کو چھوٹے حصوں میں توڑتا ہے۔',
  },
  {
    id: 'small-intestine',
    name: 'Small Intestine',
    nameUr: 'چھوٹی آنت',
    ph: '7.8 (Alkaline)',
    enzyme: 'Trypsin, Lipase, Maltase + Bile',
    enzymeUr: 'ٹرپسن، لائپیز اور بائل',
    action: 'Complete digestion of carbs, proteins, and fats; millions of villi absorb nutrients into blood.',
    actionUr: 'یہاں خوراک مکمل ہضم ہو کر وِلی (Villi) کے ذریعے خون میں جذب ہو جاتی ہے۔',
  },
  {
    id: 'large-intestine',
    name: 'Large Intestine',
    nameUr: 'بڑی آنت',
    ph: '6.5 (Slightly Acidic)',
    enzyme: 'Beneficial Gut Microbiome',
    enzymeUr: 'مفید بیکٹیریا اور پانی کا جذب ہونا',
    action: 'Reabsorbs remaining water and electrolytes and synthesizes Vitamin K.',
    actionUr: 'باقی بچا ہوا پانی اور نمکیات دوبارہ جذب ہوتے ہیں اور فضلہ خارج ہونے کے لیے تیار ہوتا ہے۔',
  },
];

export const SimulationStage: React.FC<SimulationStageProps> = ({
  experimentId,
  language,
  onSnapshotChange,
}) => {
  // Pendulum state
  const [pendulumLength, setPendulumLength] = useState(1.2);
  const [planet, setPlanet] = useState<'earth' | 'moon' | 'mars'>('earth');
  const [pendulumAngleDeg, setPendulumAngleDeg] = useState(18);
  const [pendulumRunning, setPendulumRunning] = useState(true);
  const [pendulumPhase, setPendulumPhase] = useState(0);

  // Ohm's law state
  const [voltage, setVoltage] = useState(12);
  const [resistance, setResistance] = useState(10);

  // Newton 2nd law state
  const [appliedForce, setAppliedForce] = useState(40);
  const [blockMass, setBlockMass] = useState(5);
  const [frictionMu, setFrictionMu] = useState(0.1);
  const [newtonRunning, setNewtonRunning] = useState(false);
  const [blockPos, setBlockPos] = useState(0);
  const [blockVel, setBlockVel] = useState(0);

  // Projectile state
  const [projAngle, setProjAngle] = useState(45);
  const [projSpeed, setProjSpeed] = useState(26);
  const [projRunning, setProjRunning] = useState(false);
  const [projTime, setProjTime] = useState(0);

  // Titration state
  const [naohAdded, setNaohAdded] = useState(12);

  // pH Scale state
  const [selectedPhSample, setSelectedPhSample] = useState('lemon');
  const [dilutionFactor, setDilutionFactor] = useState(0);

  // Electrolysis state
  const [dcVoltage, setDcVoltage] = useState(10);
  const [electrolytePct, setElectrolytePct] = useState(15);
  const [electrolysisOn, setElectrolysisOn] = useState(true);
  const [h2Collected, setH2Collected] = useState(16);

  // Reaction rate state
  const [rxnTemp, setRxnTemp] = useState(35);
  const [rxnConc, setRxnConc] = useState(1.5);
  const [catalystOn, setCatalystOn] = useState(false);

  // Photosynthesis state
  const [lightLevel, setLightLevel] = useState(75);
  const [co2Level, setCo2Level] = useState(65);
  const [bioTemp, setBioTemp] = useState(27);

  // Cell structure state
  const [cellType, setCellType] = useState<'plant' | 'animal'>('plant');
  const [selectedOrganelle, setSelectedOrganelle] = useState('chloroplast');

  // Digestive state
  const [digestStageIdx, setDigestStageIdx] = useState(0);

  // DNA state
  const [dnaStrand, setDnaStrand] = useState<Array<'A' | 'T' | 'C' | 'G'>>([
    'A',
    'T',
    'G',
    'C',
    'G',
    'A',
    'T',
    'C',
  ]);

  const animRef = useRef<number | null>(null);

  // Animation loop for Pendulum, Newton, Projectile, Electrolysis
  useEffect(() => {
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;

      if (experimentId === 'simple-pendulum' && pendulumRunning) {
        const g = PLANET_GRAVITY[planet].g;
        const omega = Math.sqrt(g / pendulumLength);
        setPendulumPhase((p) => p + omega * dt);
      }

      if (experimentId === 'newtons-second-law' && newtonRunning) {
        const frictionForce = frictionMu * blockMass * 9.81;
        const netF = Math.max(0, appliedForce - frictionForce);
        const accel = netF / blockMass;
        setBlockVel((v) => v + accel * dt);
        setBlockPos((pos) => {
          const next = pos + (blockVel + accel * dt) * 14 * dt;
          if (next >= 280) {
            setNewtonRunning(false);
            return 280;
          }
          return next;
        });
      }

      if (experimentId === 'projectile-motion' && projRunning) {
        const g = 9.81;
        const rad = (projAngle * Math.PI) / 180;
        const totalFlight = (2 * projSpeed * Math.sin(rad)) / g;
        setProjTime((t) => {
          const next = t + dt;
          if (next >= totalFlight) {
            setProjRunning(false);
            return totalFlight;
          }
          return next;
        });
      }

      if (experimentId === 'water-electrolysis' && electrolysisOn) {
        const rate = ((dcVoltage - 1.5) * (0.4 + electrolytePct / 30)) * 0.35;
        if (rate > 0) {
          setH2Collected((v) => (v >= 40 ? 40 : Number((v + rate * dt).toFixed(2))));
        }
      }

      animRef.current = requestAnimationFrame(tick);
    };

    animRef.current = requestAnimationFrame(tick);
    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current);
    };
  }, [
    experimentId,
    pendulumRunning,
    pendulumLength,
    planet,
    newtonRunning,
    appliedForce,
    blockMass,
    frictionMu,
    blockVel,
    projRunning,
    projAngle,
    projSpeed,
    electrolysisOn,
    dcVoltage,
    electrolytePct,
  ]);

  // Derived computations & snapshot sync
  const snapshot = useMemo<SimulationSnapshot>((): SimulationSnapshot => {
    switch (experimentId) {
      case 'simple-pendulum': {
        const g = PLANET_GRAVITY[planet].g;
        const period = 2 * Math.PI * Math.sqrt(pendulumLength / g);
        const freq = 1 / period;
        return {
          parameters: {
            Length: `${pendulumLength.toFixed(2)} m`,
            Gravity: `${g} m/s² (${PLANET_GRAVITY[planet].label})`,
            ReleaseAngle: `${pendulumAngleDeg}°`,
          },
          measurements: {
            'Time Period (T)': `${period.toFixed(2)} s`,
            'Frequency (f)': `${freq.toFixed(2)} Hz`,
            'Angular Freq (ω)': `${Math.sqrt(g / pendulumLength).toFixed(2)} rad/s`,
          },
        };
      }
      case 'ohms-law': {
        const current = voltage / resistance;
        const power = voltage * current;
        return {
          parameters: { Voltage: `${voltage} V`, Resistance: `${resistance} Ω` },
          measurements: {
            'Current (I)': `${current.toFixed(2)} A`,
            'Power (P)': `${power.toFixed(1)} W`,
            'Circuit State': current > 2.5 ? 'High Current' : 'Nominal',
          },
        };
      }
      case 'newtons-second-law': {
        const fFriction = frictionMu * blockMass * 9.81;
        const fNet = Math.max(0, appliedForce - fFriction);
        const accel = fNet / blockMass;
        return {
          parameters: {
            AppliedForce: `${appliedForce} N`,
            Mass: `${blockMass} kg`,
            FrictionCoeff: frictionMu.toFixed(2),
          },
          measurements: {
            'Friction Force': `${fFriction.toFixed(1)} N`,
            'Net Force': `${fNet.toFixed(1)} N`,
            'Acceleration (a)': `${accel.toFixed(2)} m/s²`,
          },
        };
      }
      case 'projectile-motion': {
        const g = 9.81;
        const rad = (projAngle * Math.PI) / 180;
        const tFlight = (2 * projSpeed * Math.sin(rad)) / g;
        const maxH = (projSpeed ** 2 * Math.sin(rad) ** 2) / (2 * g);
        const range = (projSpeed ** 2 * Math.sin(2 * rad)) / g;
        return {
          parameters: { Angle: `${projAngle}°`, InitialSpeed: `${projSpeed} m/s` },
          measurements: {
            'Horizontal Range': `${range.toFixed(1)} m`,
            'Max Height': `${maxH.toFixed(1)} m`,
            'Time of Flight': `${tFlight.toFixed(2)} s`,
          },
        };
      }
      case 'acid-base-titration': {
        // 25 mL of 0.1M HCl + naohAdded mL of 0.1M NaOH
        const totalVol = 25 + naohAdded;
        const molesH = 25 * 0.1;
        const molesOH = naohAdded * 0.1;
        let ph = 7.0;
        if (molesH > molesOH + 0.001) {
          const concH = (molesH - molesOH) / totalVol;
          ph = -Math.log10(concH);
        } else if (molesOH > molesH + 0.001) {
          const concOH = (molesOH - molesH) / totalVol;
          ph = 14 + Math.log10(concOH);
        }
        const status =
          naohAdded < 24.5
            ? 'Acidic (Colorless)'
            : naohAdded <= 25.5
            ? 'Equivalence Endpoint (Pale Pink)'
            : 'Excess Base (Deep Magenta)';
        return {
          parameters: { Acid: '25.0 mL 0.1M HCl', NaOH_Added: `${naohAdded.toFixed(1)} mL` },
          measurements: {
            'Solution pH': ph.toFixed(2),
            'Indicator Color': status,
            'Total Volume': `${totalVol.toFixed(1)} mL`,
          },
        };
      }
      case 'ph-scale': {
        const sample = PH_SAMPLES.find((s) => s.id === selectedPhSample) || PH_SAMPLES[1];
        const shiftedPh = sample.basePh + (7 - sample.basePh) * (dilutionFactor / 100) * 0.65;
        const hConc = Math.pow(10, -shiftedPh);
        const category =
          shiftedPh < 6.5 ? 'Acidic' : shiftedPh <= 7.5 ? 'Neutral' : 'Alkaline / Basic';
        return {
          parameters: { Sample: sample.name, Dilution: `${dilutionFactor}%` },
          measurements: {
            'pH Reading': shiftedPh.toFixed(2),
            '[H⁺] Molarity': `${hConc.toExponential(1)} M`,
            Classification: category,
          },
        };
      }
      case 'water-electrolysis': {
        const o2Vol = h2Collected / 2;
        const currentA = electrolysisOn ? Math.max(0, (dcVoltage - 1.23) * (0.12 + electrolytePct / 120)) : 0;
        return {
          parameters: { Voltage: `${dcVoltage} V`, Electrolyte: `${electrolytePct}%`, Power: electrolysisOn ? 'ON' : 'OFF' },
          measurements: {
            'H₂ Gas (Cathode)': `${h2Collected.toFixed(1)} mL`,
            'O₂ Gas (Anode)': `${o2Vol.toFixed(1)} mL`,
            'Cell Current': `${currentA.toFixed(2)} A`,
          },
        };
      }
      case 'reaction-rate': {
        const tempFactor = Math.pow(2, (rxnTemp - 25) / 10);
        const catalystFactor = catalystOn ? 2.8 : 1;
        const rate = 1.4 * rxnConc * tempFactor * catalystFactor;
        return {
          parameters: {
            Temperature: `${rxnTemp} °C`,
            Concentration: `${rxnConc.toFixed(1)} M`,
            Catalyst: catalystOn ? 'Present' : 'None',
          },
          measurements: {
            'Gas Rate': `${rate.toFixed(1)} mL/s`,
            'Collision Factor': `${(tempFactor * rxnConc).toFixed(2)}×`,
            'Activation Barrier': catalystOn ? 'Lowered (Catalyzed)' : 'Standard Ea',
          },
        };
      }
      case 'photosynthesis': {
        const tempEff = bioTemp <= 35 ? Math.max(0.15, 1 - Math.abs(bioTemp - 28) / 30) : Math.max(0.05, 1 - (bioTemp - 35) / 12);
        const limiting = Math.min(lightLevel, co2Level) / 100;
        const bubblesPerMin = Math.round(limiting * tempEff * 58);
        return {
          parameters: { Light: `${lightLevel}%`, CO2: `${co2Level}%`, Temp: `${bioTemp} °C` },
          measurements: {
            'O₂ Bubble Rate': `${bubblesPerMin} bubbles/min`,
            'Glucose Output': `${(bubblesPerMin * 0.18).toFixed(1)} mg/hr`,
            'Enzyme Status': bioTemp > 40 ? 'Denaturing' : 'Optimal',
          },
        };
      }
      case 'cell-structure': {
        const org = CELL_ORGANELLES.find((o) => o.id === selectedOrganelle) || CELL_ORGANELLES[0];
        return {
          parameters: { CellModel: cellType === 'plant' ? 'Plant Cell' : 'Animal Cell', Focus: org.name },
          measurements: {
            'Selected Organelle': org.name,
            'Cell Type': cellType === 'plant' ? 'Eukaryotic (Autotrophic)' : 'Eukaryotic (Heterotrophic)',
          },
        };
      }
      case 'digestive-system': {
        const st = DIGESTIVE_STAGES[digestStageIdx] || DIGESTIVE_STAGES[0];
        return {
          parameters: { Stage: st.name },
          measurements: {
            'Local pH': st.ph,
            'Active Enzyme': st.enzyme,
          },
        };
      }
      case 'dna-structure': {
        const gc = dnaStrand.filter((b) => b === 'G' || b === 'C').length;
        const gcPct = Math.round((gc / dnaStrand.length) * 100);
        const comp = dnaStrand.map((b) => (b === 'A' ? 'T' : b === 'T' ? 'A' : b === 'C' ? 'G' : 'C')).join('');
        const mrna = dnaStrand.map((b) => (b === 'A' ? 'U' : b === 'T' ? 'A' : b === 'C' ? 'G' : 'C')).join('');
        return {
          parameters: { Template: `5′-${dnaStrand.join('')}-3′` },
          measurements: {
            'Complementary': `3′-${comp}-5′`,
            'mRNA Transcript': `3′-${mrna}-5′`,
            'GC Content': `${gcPct}%`,
          },
        };
      }
      default:
        return { parameters: {}, measurements: {} };
    }
  }, [
    experimentId,
    pendulumLength,
    planet,
    pendulumAngleDeg,
    voltage,
    resistance,
    appliedForce,
    blockMass,
    frictionMu,
    projAngle,
    projSpeed,
    naohAdded,
    selectedPhSample,
    dilutionFactor,
    dcVoltage,
    electrolytePct,
    electrolysisOn,
    h2Collected,
    rxnTemp,
    rxnConc,
    catalystOn,
    lightLevel,
    co2Level,
    bioTemp,
    cellType,
    selectedOrganelle,
    digestStageIdx,
    dnaStrand,
  ]);

  useEffect(() => {
    onSnapshotChange(snapshot);
  }, [snapshot, onSnapshotChange]);

  // Render individual interactive stage
  const renderVisualStage = () => {
    if (experimentId === 'simple-pendulum') {
      const currentDeg = pendulumAngleDeg * Math.cos(pendulumPhase);
      const rad = (currentDeg * Math.PI) / 180;
      const rodPx = 75 + pendulumLength * 62;
      const pivotX = 240;
      const pivotY = 30;
      const bobX = pivotX + rodPx * Math.sin(rad);
      const bobY = pivotY + rodPx * Math.cos(rad);

      return (
        <div className="space-y-4">
          <div className="rounded-xl bg-slate-900 border border-slate-800 p-4 flex flex-col items-center">
            <svg viewBox="0 0 480 280" className="w-full max-w-lg h-64">
              <defs>
                <radialGradient id="bobGrad" cx="35%" cy="35%" r="65%">
                  <stop offset="0%" stopColor="#fde68a" />
                  <stop offset="65%" stopColor="#d97706" />
                  <stop offset="100%" stopColor="#78350f" />
                </radialGradient>
              </defs>
              {/* Protractor arc */}
              <path
                d={`M ${pivotX - 95} ${pivotY + 60} A 110 110 0 0 0 ${pivotX + 95} ${pivotY + 60}`}
                fill="none"
                stroke="#334155"
                strokeDasharray="4 4"
                strokeWidth="1.5"
              />
              {/* Vertical equilibrium line */}
              <line x1={pivotX} y1={pivotY} x2={pivotX} y2={255} stroke="#334155" strokeDasharray="3 4" />
              {/* Support beam */}
              <rect x="130" y="18" width="220" height="12" rx="4" fill="#475569" />
              <circle cx={pivotX} cy={pivotY} r="5" fill="#38bdf8" />
              {/* String */}
              <line x1={pivotX} y1={pivotY} x2={bobX} y2={bobY} stroke="#e2e8f0" strokeWidth="2.5" />
              {/* Bob */}
              <circle cx={bobX} cy={bobY} r="18" fill="url(#bobGrad)" stroke="#fbbf24" strokeWidth="1.5" />
              <text x="18" y="34" fill="#94a3b8" fontSize="12" fontFamily="JetBrains Mono">
                θ = {currentDeg.toFixed(1)}°
              </text>
              <text x="18" y="54" fill="#38bdf8" fontSize="12" fontFamily="JetBrains Mono">
                L = {pendulumLength.toFixed(2)} m
              </text>
            </svg>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-slate-50 border border-slate-200 rounded-xl p-4">
            <label className="space-y-1.5 text-xs">
              <div className="flex justify-between font-medium text-slate-700">
                <span>{pickLabel('String Length', 'ڈوری کی لمبائی', language)}</span>
                <span className="font-mono tabular-nums text-sky-700">{pendulumLength.toFixed(2)} m</span>
              </div>
              <input
                type="range"
                min={0.5}
                max={2.5}
                step={0.05}
                value={pendulumLength}
                onChange={(e) => setPendulumLength(Number(e.target.value))}
                className="w-full accent-sky-600"
              />
            </label>

            <label className="space-y-1.5 text-xs">
              <div className="flex justify-between font-medium text-slate-700">
                <span>{pickLabel('Release Angle', 'زاویہ', language)}</span>
                <span className="font-mono tabular-nums text-sky-700">{pendulumAngleDeg}°</span>
              </div>
              <input
                type="range"
                min={5}
                max={35}
                step={1}
                value={pendulumAngleDeg}
                onChange={(e) => setPendulumAngleDeg(Number(e.target.value))}
                className="w-full accent-sky-600"
              />
            </label>

            <div className="space-y-1.5 text-xs">
              <div className="font-medium text-slate-700">
                {pickLabel('Gravity Environment', 'کششِ ثقل', language)}
              </div>
              <div className="grid grid-cols-3 gap-1">
                {(['earth', 'moon', 'mars'] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPlanet(p)}
                    className={`py-1.5 px-2 rounded-lg text-xs font-medium border transition-colors ${
                      planet === p
                        ? 'bg-sky-600 text-white border-sky-600'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {language === 'ur' ? PLANET_GRAVITY[p].labelUr : PLANET_GRAVITY[p].label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPendulumRunning((r) => !r)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold transition-colors"
            >
              {pendulumRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{pendulumRunning ? pickLabel('Pause', 'روکیں', language) : pickLabel('Start', 'شروع کریں', language)}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setPendulumLength(1.2);
                setPlanet('earth');
                setPendulumAngleDeg(18);
                setPendulumPhase(0);
                setPendulumRunning(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{pickLabel('Reset', 'دوبارہ سیٹ', language)}</span>
            </button>
          </div>
        </div>
      );
    }

    if (experimentId === 'ohms-law') {
      const current = voltage / resistance;
      const glowOpacity = Math.min(1, current / 4);
      return (
        <div className="space-y-4">
          <div className="rounded-xl bg-slate-900 border border-slate-800 p-4 flex flex-col items-center">
            <svg viewBox="0 0 480 250" className="w-full max-w-lg h-60">
              {/* Circuit wire loop */}
              <rect x="85" y="45" width="310" height="155" rx="16" fill="none" stroke="#38bdf8" strokeWidth="3" />
              {/* Battery */}
              <rect x="64" y="95" width="42" height="54" rx="6" fill="#0f172a" stroke="#64748b" />
              <line x1="72" y1="114" x2="98" y2="114" stroke="#f59e0b" strokeWidth="4" />
              <line x1="78" y1="130" x2="92" y2="130" stroke="#94a3b8" strokeWidth="3" />
              <text x="55" y="168" fill="#fbbf24" fontSize="12" fontFamily="JetBrains Mono">
                {voltage} V
              </text>
              {/* Resistor */}
              <rect x="190" y="30" width="100" height="30" rx="6" fill="#1e293b" stroke="#94a3b8" />
              <path
                d="M 200 45 L 210 37 L 220 53 L 230 37 L 240 53 L 250 37 L 260 53 L 270 37 L 280 45"
                fill="none"
                stroke="#f8fafc"
                strokeWidth="2"
              />
              <text x="215" y="22" fill="#e2e8f0" fontSize="12" fontFamily="JetBrains Mono">
                R = {resistance} Ω
              </text>
              {/* Lamp bulb */}
              <circle cx="395" cy="122" r={22 + glowOpacity * 16} fill={`rgba(250, 204, 21, ${0.15 + glowOpacity * 0.45})`} />
              <circle cx="395" cy="122" r="18" fill={`rgba(253, 224, 71, ${0.25 + glowOpacity * 0.75})`} stroke="#fde047" strokeWidth="2" />
              {/* Ammeter readout */}
              <rect x="190" y="182" width="100" height="36" rx="8" fill="#0f172a" stroke="#38bdf8" strokeWidth="1.5" />
              <text x="205" y="205" fill="#38bdf8" fontSize="13" fontWeight="600" fontFamily="JetBrains Mono">
                I = {current.toFixed(2)} A
              </text>
            </svg>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-slate-50 border border-slate-200 rounded-xl p-4">
            <label className="space-y-1.5 text-xs">
              <div className="flex justify-between font-medium text-slate-700">
                <span>{pickLabel('DC Voltage (V)', 'وولٹیج', language)}</span>
                <span className="font-mono tabular-nums text-sky-700">{voltage} V</span>
              </div>
              <input type="range" min={1} max={24} step={1} value={voltage} onChange={(e) => setVoltage(Number(e.target.value))} className="w-full accent-sky-600" />
            </label>
            <label className="space-y-1.5 text-xs">
              <div className="flex justify-between font-medium text-slate-700">
                <span>{pickLabel('Resistance (R)', 'مزاحمت', language)}</span>
                <span className="font-mono tabular-nums text-sky-700">{resistance} Ω</span>
              </div>
              <input type="range" min={2} max={50} step={1} value={resistance} onChange={(e) => setResistance(Number(e.target.value))} className="w-full accent-sky-600" />
            </label>
          </div>
        </div>
      );
    }

    if (experimentId === 'newtons-second-law') {
      const fFriction = frictionMu * blockMass * 9.81;
      const fNet = Math.max(0, appliedForce - fFriction);
      const accel = fNet / blockMass;
      return (
        <div className="space-y-4">
          <div className="rounded-xl bg-slate-900 border border-slate-800 p-4">
            <svg viewBox="0 0 480 220" className="w-full h-56">
              {/* Ground Track */}
              <rect x="20" y="165" width="440" height="16" rx="4" fill="#334155" />
              {/* Sliding Block */}
              <g transform={`translate(${40 + blockPos}, 105)`}>
                <rect width="68" height="60" rx="6" fill="#0284c7" stroke="#7dd3fc" strokeWidth="2" />
                <text x="14" y="36" fill="#ffffff" fontSize="13" fontWeight="700" fontFamily="JetBrains Mono">
                  {blockMass} kg
                </text>
                {/* Applied Force Vector */}
                <line x1="68" y1="30" x2={75 + appliedForce * 0.9} y2="30" stroke="#22c55e" strokeWidth="3" />
                <text x="74" y="20" fill="#4ade80" fontSize="11" fontFamily="JetBrains Mono">
                  F={appliedForce}N
                </text>
                {/* Friction Vector */}
                {fFriction > 0 && (
                  <>
                    <line x1="0" y1="48" x2={-Math.min(35, fFriction * 0.8)} y2="48" stroke="#f97316" strokeWidth="3" />
                    <text x="-30" y="38" fill="#fb923c" fontSize="10" fontFamily="JetBrains Mono">
                      f={fFriction.toFixed(1)}N
                    </text>
                  </>
                )}
              </g>
              <text x="24" y="32" fill="#38bdf8" fontSize="13" fontFamily="JetBrains Mono">
                a = {accel.toFixed(2)} m/s² | v = {blockVel.toFixed(1)} m/s
              </text>
            </svg>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-slate-50 border border-slate-200 rounded-xl p-4">
            <label className="space-y-1.5 text-xs">
              <div className="flex justify-between font-medium text-slate-700">
                <span>{pickLabel('Applied Force', 'لگائی گئی قوت', language)}</span>
                <span className="font-mono tabular-nums text-sky-700">{appliedForce} N</span>
              </div>
              <input type="range" min={5} max={100} step={5} value={appliedForce} onChange={(e) => setAppliedForce(Number(e.target.value))} className="w-full accent-sky-600" />
            </label>
            <label className="space-y-1.5 text-xs">
              <div className="flex justify-between font-medium text-slate-700">
                <span>{pickLabel('Object Mass', 'کمیت', language)}</span>
                <span className="font-mono tabular-nums text-sky-700">{blockMass} kg</span>
              </div>
              <input type="range" min={1} max={20} step={1} value={blockMass} onChange={(e) => setBlockMass(Number(e.target.value))} className="w-full accent-sky-600" />
            </label>
            <label className="space-y-1.5 text-xs">
              <div className="flex justify-between font-medium text-slate-700">
                <span>{pickLabel('Friction (μ)', 'رگڑ', language)}</span>
                <span className="font-mono tabular-nums text-sky-700">{frictionMu.toFixed(2)}</span>
              </div>
              <input type="range" min={0} max={0.4} step={0.05} value={frictionMu} onChange={(e) => setFrictionMu(Number(e.target.value))} className="w-full accent-sky-600" />
            </label>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (blockPos >= 275) {
                  setBlockPos(0);
                  setBlockVel(0);
                }
                setNewtonRunning((r) => !r);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold"
            >
              {newtonRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{newtonRunning ? pickLabel('Pause', 'روکیں', language) : pickLabel('Apply Force', 'قوت لگائیں', language)}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setNewtonRunning(false);
                setBlockPos(0);
                setBlockVel(0);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs font-medium"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{pickLabel('Reset', 'دوبارہ سیٹ', language)}</span>
            </button>
          </div>
        </div>
      );
    }

    if (experimentId === 'projectile-motion') {
      const g = 9.81;
      const rad = (projAngle * Math.PI) / 180;
      const tFlight = (2 * projSpeed * Math.sin(rad)) / g;
      const scale = 2.6;
      const points: string[] = [];
      for (let i = 0; i <= 40; i++) {
        const t = (tFlight * i) / 40;
        const x = 40 + projSpeed * Math.cos(rad) * t * scale;
        const y = 215 - (projSpeed * Math.sin(rad) * t - 0.5 * g * t * t) * scale;
        points.push(`${x.toFixed(1)},${y.toFixed(1)}`);
      }
      const curX = 40 + projSpeed * Math.cos(rad) * projTime * scale;
      const curY = 215 - (projSpeed * Math.sin(rad) * projTime - 0.5 * g * projTime * projTime) * scale;

      return (
        <div className="space-y-4">
          <div className="rounded-xl bg-slate-900 border border-slate-800 p-4">
            <svg viewBox="0 0 480 240" className="w-full h-60">
              <line x1="20" y1="215" x2="460" y2="215" stroke="#475569" strokeWidth="2" />
              <polyline points={points.join(' ')} fill="none" stroke="#38bdf8" strokeDasharray="5 4" strokeWidth="2" />
              <circle cx={Math.min(460, curX)} cy={Math.min(215, Math.max(15, curY))} r="8" fill="#fbbf24" stroke="#ffffff" strokeWidth="1.5" />
              <text x="20" y="28" fill="#94a3b8" fontSize="12" fontFamily="JetBrains Mono">
                t = {projTime.toFixed(2)}s / {tFlight.toFixed(2)}s
              </text>
            </svg>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-slate-50 border border-slate-200 rounded-xl p-4">
            <label className="space-y-1.5 text-xs">
              <div className="flex justify-between font-medium text-slate-700">
                <span>{pickLabel('Launch Angle', 'لانچ زاویہ', language)}</span>
                <span className="font-mono tabular-nums text-sky-700">{projAngle}°</span>
              </div>
              <input type="range" min={15} max={80} step={1} value={projAngle} onChange={(e) => { setProjAngle(Number(e.target.value)); setProjTime(0); setProjRunning(false); }} className="w-full accent-sky-600" />
            </label>
            <label className="space-y-1.5 text-xs">
              <div className="flex justify-between font-medium text-slate-700">
                <span>{pickLabel('Initial Velocity', 'ابتدائی رفتار', language)}</span>
                <span className="font-mono tabular-nums text-sky-700">{projSpeed} m/s</span>
              </div>
              <input type="range" min={10} max={38} step={1} value={projSpeed} onChange={(e) => { setProjSpeed(Number(e.target.value)); setProjTime(0); setProjRunning(false); }} className="w-full accent-sky-600" />
            </label>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setProjTime(0);
                setProjRunning(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold"
            >
              <Play className="w-3.5 h-3.5" />
              <span>{pickLabel('Launch Projectile', 'فائر کریں', language)}</span>
            </button>
          </div>
        </div>
      );
    }

    if (experimentId === 'acid-base-titration') {
      const ph = Number(snapshot.measurements['Solution pH']);
      const liquidColor = ph < 8.0 ? '#e0f2fe' : ph < 10.2 ? '#f9a8d4' : '#db2777';
      return (
        <div className="space-y-4">
          <div className="rounded-xl bg-slate-900 border border-slate-800 p-4 flex flex-col items-center">
            <svg viewBox="0 0 420 250" className="w-full max-w-md h-60">
              {/* Burette */}
              <rect x="198" y="16" width="24" height="105" rx="3" fill="#1e293b" stroke="#94a3b8" strokeWidth="1.5" />
              <rect x="200" y={20 + (naohAdded / 50) * 95} width="20" height={Math.max(4, 98 - (naohAdded / 50) * 95)} fill="#38bdf8" opacity="0.65" />
              <line x1="210" y1="121" x2="210" y2="136" stroke="#cbd5e1" strokeWidth="3" />
              {/* Conical Flask */}
              <path d="M 192 145 L 228 145 L 265 225 L 155 225 Z" fill="#1e293b" stroke="#cbd5e1" strokeWidth="2" />
              <path d="M 172 192 L 248 192 L 261 222 L 159 222 Z" fill={liquidColor} opacity="0.88" />
              <text x="20" y="40" fill="#e2e8f0" fontSize="12" fontFamily="JetBrains Mono">
                NaOH: {naohAdded.toFixed(1)} mL
              </text>
              <text x="20" y="62" fill="#38bdf8" fontSize="14" fontWeight="700" fontFamily="JetBrains Mono">
                pH: {ph.toFixed(2)}
              </text>
            </svg>
          </div>
          <div className="flex flex-wrap items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl p-4">
            <button type="button" onClick={() => setNaohAdded((v) => Math.min(50, Number((v + 5).toFixed(1))))} className="px-3.5 py-2 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold">
              +5.0 mL NaOH
            </button>
            <button type="button" onClick={() => setNaohAdded((v) => Math.min(50, Number((v + 1).toFixed(1))))} className="px-3.5 py-2 rounded-lg bg-sky-100 hover:bg-sky-200 text-sky-900 text-xs font-semibold">
              +1.0 mL NaOH
            </button>
            <button type="button" onClick={() => setNaohAdded((v) => Math.min(50, Number((v + 0.2).toFixed(1))))} className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold">
              +0.2 mL {pickLabel('Drop', 'قطرہ', language)}
            </button>
            <button type="button" onClick={() => setNaohAdded(0)} className="ml-auto inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs font-medium">
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{pickLabel('Reset Flask', 'دوبارہ شروع', language)}</span>
            </button>
          </div>
        </div>
      );
    }

    if (experimentId === 'ph-scale') {
      const sample = PH_SAMPLES.find((s) => s.id === selectedPhSample) || PH_SAMPLES[1];
      const phVal = Number(snapshot.measurements['pH Reading']);
      const markerPct = Math.min(100, Math.max(0, (phVal / 14) * 100));
      return (
        <div className="space-y-4">
          <div className="rounded-xl bg-white border border-slate-200 p-5 space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs text-slate-500">{pickLabel('Active Sample', 'منتخب نمونہ', language)}</div>
                <div className="text-lg font-bold text-slate-900">
                  {pickLabel(sample.name, sample.nameUr, language)}
                </div>
              </div>
              <div className="text-right">
                <div className="text-3xl font-bold font-mono tabular-nums text-slate-900">pH {phVal.toFixed(2)}</div>
                <div className="text-xs font-medium text-slate-600">{snapshot.measurements.Classification}</div>
              </div>
            </div>

            {/* Universal Indicator Spectrum Bar */}
            <div className="space-y-2">
              <div className="relative h-8 rounded-lg overflow-hidden border border-slate-200 flex">
                {['#dc2626','#ea580c','#f59e0b','#eab308','#84cc16','#22c55e','#10b981','#14b8a6','#06b6d4','#0ea5e9','#2563eb','#4f46e5','#6d28d9','#7e22ce','#581c87'].map((c, idx) => (
                  <div key={idx} className="flex-1 h-full flex items-center justify-center text-[10px] font-mono text-white font-semibold" style={{ backgroundColor: c }}>
                    {idx}
                  </div>
                ))}
              </div>
              <div className="relative h-4">
                <div
                  className="absolute -top-1 -translate-x-1/2 w-4 h-4 rotate-45 bg-slate-900 border-2 border-white shadow"
                  style={{ left: `${markerPct}%` }}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {PH_SAMPLES.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSelectedPhSample(s.id)}
                  className={`p-2.5 rounded-lg border text-left text-xs transition-all ${
                    selectedPhSample === s.id
                      ? 'bg-sky-50 border-sky-400 text-sky-900 font-semibold'
                      : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <div>{language === 'ur' ? s.nameUr : s.name}</div>
                </button>
              ))}
            </div>
          </div>

          <label className="block space-y-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl p-4">
            <div className="flex justify-between font-medium text-slate-700">
              <span>{pickLabel('Dilute with Distilled Water', 'خالص پانی کی ملاوٹ', language)}</span>
              <span className="font-mono tabular-nums text-sky-700">{dilutionFactor}%</span>
            </div>
            <input type="range" min={0} max={100} step={5} value={dilutionFactor} onChange={(e) => setDilutionFactor(Number(e.target.value))} className="w-full accent-sky-600" />
          </label>
        </div>
      );
    }

    if (experimentId === 'water-electrolysis') {
      const o2Height = Math.min(90, (h2Collected / 2) * 2.2);
      const h2Height = Math.min(180, h2Collected * 2.2);
      return (
        <div className="space-y-4">
          <div className="rounded-xl bg-slate-900 border border-slate-800 p-4 flex flex-col items-center">
            <svg viewBox="0 0 420 250" className="w-full max-w-md h-60">
              {/* Cathode tube (H2) */}
              <rect x="115" y="25" width="46" height="190" rx="8" fill="#1e293b" stroke="#94a3b8" strokeWidth="2" />
              <rect x="117" y={27 + h2Height} width="42" height={186 - h2Height} fill="#0284c7" opacity="0.5" />
              <text x="118" y="232" fill="#38bdf8" fontSize="11" fontFamily="JetBrains Mono">H₂ (−) {h2Collected.toFixed(1)}mL</text>
              {/* Anode tube (O2) */}
              <rect x="255" y="25" width="46" height="190" rx="8" fill="#1e293b" stroke="#94a3b8" strokeWidth="2" />
              <rect x="257" y={27 + o2Height} width="42" height={186 - o2Height} fill="#0284c7" opacity="0.5" />
              <text x="252" y="232" fill="#4ade80" fontSize="11" fontFamily="JetBrains Mono">O₂ (+) {(h2Collected / 2).toFixed(1)}mL</text>
              {/* Cross bridge */}
              <rect x="161" y="160" width="94" height="18" fill="#0284c7" opacity="0.45" />
            </svg>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-slate-50 border border-slate-200 rounded-xl p-4">
            <label className="space-y-1.5 text-xs">
              <div className="flex justify-between font-medium text-slate-700">
                <span>{pickLabel('DC Voltage', 'ڈی سی وولٹیج', language)}</span>
                <span className="font-mono tabular-nums text-sky-700">{dcVoltage} V</span>
              </div>
              <input type="range" min={2} max={18} step={1} value={dcVoltage} onChange={(e) => setDcVoltage(Number(e.target.value))} className="w-full accent-sky-600" />
            </label>
            <label className="space-y-1.5 text-xs">
              <div className="flex justify-between font-medium text-slate-700">
                <span>{pickLabel('Electrolyte Concentration', 'الیکٹرولائٹ', language)}</span>
                <span className="font-mono tabular-nums text-sky-700">{electrolytePct}%</span>
              </div>
              <input type="range" min={0} max={30} step={5} value={electrolytePct} onChange={(e) => setElectrolytePct(Number(e.target.value))} className="w-full accent-sky-600" />
            </label>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => setElectrolysisOn((v) => !v)} className="px-4 py-2 rounded-lg bg-sky-600 text-white text-xs font-semibold">
              {electrolysisOn ? pickLabel('Turn Power OFF', 'پاور بند کریں', language) : pickLabel('Turn Power ON', 'پاور آن کریں', language)}
            </button>
            <button type="button" onClick={() => setH2Collected(0)} className="px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs font-medium">
              {pickLabel('Empty Gas Tubes', 'گیس ٹیوب خالی کریں', language)}
            </button>
          </div>
        </div>
      );
    }

    if (experimentId === 'reaction-rate') {
      const particleCount = Math.round(rxnConc * 12);
      const speedDuration = Math.max(0.5, 4 - rxnTemp / 28 - (catalystOn ? 0.7 : 0));
      return (
        <div className="space-y-4">
          <div className="rounded-xl bg-slate-900 border border-slate-800 p-5 space-y-4">
            <div className="flex justify-between items-center text-xs font-mono text-slate-300">
              <span>{pickLabel('Collision Chamber', 'ذرات کے ٹکراؤ کا چیمبر', language)}</span>
              <span className="text-emerald-400">{snapshot.measurements['Gas Rate']}</span>
            </div>
            <div className="relative h-44 rounded-lg bg-slate-950 border border-slate-800 overflow-hidden grid grid-cols-8 gap-2 p-4 items-center justify-items-center">
              {Array.from({ length: particleCount }).map((_, idx) => (
                <div
                  key={idx}
                  className={`w-3.5 h-3.5 rounded-full ${
                    idx % 2 === 0 ? 'bg-sky-400' : 'bg-amber-400'
                  } animate-bounce`}
                  style={{
                    animationDuration: `${(speedDuration * (0.7 + (idx % 4) * 0.15)).toFixed(2)}s`,
                  }}
                />
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-slate-50 border border-slate-200 rounded-xl p-4">
            <label className="space-y-1.5 text-xs">
              <div className="flex justify-between font-medium text-slate-700">
                <span>{pickLabel('Temperature', 'درجہ حرارت', language)}</span>
                <span className="font-mono tabular-nums text-sky-700">{rxnTemp} °C</span>
              </div>
              <input type="range" min={10} max={90} step={5} value={rxnTemp} onChange={(e) => setRxnTemp(Number(e.target.value))} className="w-full accent-sky-600" />
            </label>
            <label className="space-y-1.5 text-xs">
              <div className="flex justify-between font-medium text-slate-700">
                <span>{pickLabel('Concentration', 'ارتکاز', language)}</span>
                <span className="font-mono tabular-nums text-sky-700">{rxnConc.toFixed(1)} M</span>
              </div>
              <input type="range" min={0.5} max={2.5} step={0.5} value={rxnConc} onChange={(e) => setRxnConc(Number(e.target.value))} className="w-full accent-sky-600" />
            </label>
            <div className="flex items-center justify-between pt-2">
              <span className="text-xs font-medium text-slate-700">{pickLabel('Catalyst', 'عمل انگیز', language)}</span>
              <button
                type="button"
                onClick={() => setCatalystOn((c) => !c)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  catalystOn ? 'bg-emerald-600 text-white' : 'bg-white border border-slate-300 text-slate-700'
                }`}
              >
                {catalystOn ? pickLabel('Active', 'فعال', language) : pickLabel('Off', 'بند', language)}
              </button>
            </div>
          </div>
        </div>
      );
    }

    if (experimentId === 'photosynthesis') {
      const bubbles = Number(String(snapshot.measurements['O₂ Bubble Rate']).split(' ')[0]);
      const bubbleCount = Math.min(12, Math.max(1, Math.round(bubbles / 5)));
      return (
        <div className="space-y-4">
          <div className="rounded-xl bg-slate-900 border border-slate-800 p-4 flex flex-col items-center">
            <svg viewBox="0 0 420 230" className="w-full max-w-md h-56">
              {/* Sun / Lamp glow */}
              <circle cx="65" cy="55" r={16 + (lightLevel / 100) * 18} fill="#fde047" opacity={0.25 + (lightLevel / 100) * 0.6} />
              <circle cx="65" cy="55" r="14" fill="#facc15" />
              {/* Beaker with water */}
              <rect x="145" y="45" width="150" height="165" rx="10" fill="#0c4a6e" fillOpacity="0.45" stroke="#7dd3fc" strokeWidth="2" />
              {/* Elodea stem & leaves */}
              <line x1="220" y1="195" x2="220" y2="115" stroke="#22c55e" strokeWidth="4" />
              <ellipse cx="204" cy="165" rx="14" ry="6" fill="#16a34a" />
              <ellipse cx="236" cy="150" rx="14" ry="6" fill="#22c55e" />
              <ellipse cx="206" cy="132" rx="13" ry="5" fill="#4ade80" />
              {/* Oxygen bubbles */}
              {Array.from({ length: bubbles > 0 ? bubbleCount : 0 }).map((_, i) => (
                <circle key={i} cx={214 + (i % 3) * 6} cy={110 - i * 5} r="3.5" fill="#bae6fd" />
              ))}
              <text x="16" y="210" fill="#4ade80" fontSize="12" fontFamily="JetBrains Mono">
                O₂: {bubbles}/min
              </text>
            </svg>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-slate-50 border border-slate-200 rounded-xl p-4">
            <label className="space-y-1.5 text-xs">
              <div className="flex justify-between font-medium text-slate-700">
                <span>{pickLabel('Light Intensity', 'روشنی کی شدت', language)}</span>
                <span className="font-mono tabular-nums text-sky-700">{lightLevel}%</span>
              </div>
              <input type="range" min={0} max={100} step={5} value={lightLevel} onChange={(e) => setLightLevel(Number(e.target.value))} className="w-full accent-sky-600" />
            </label>
            <label className="space-y-1.5 text-xs">
              <div className="flex justify-between font-medium text-slate-700">
                <span>{pickLabel('CO₂ Concentration', 'کاربن ڈائی آکسائیڈ', language)}</span>
                <span className="font-mono tabular-nums text-sky-700">{co2Level}%</span>
              </div>
              <input type="range" min={0} max={100} step={5} value={co2Level} onChange={(e) => setCo2Level(Number(e.target.value))} className="w-full accent-sky-600" />
            </label>
            <label className="space-y-1.5 text-xs">
              <div className="flex justify-between font-medium text-slate-700">
                <span>{pickLabel('Water Temp', 'درجہ حرارت', language)}</span>
                <span className="font-mono tabular-nums text-sky-700">{bioTemp} °C</span>
              </div>
              <input type="range" min={10} max={48} step={1} value={bioTemp} onChange={(e) => setBioTemp(Number(e.target.value))} className="w-full accent-sky-600" />
            </label>
          </div>
        </div>
      );
    }

    if (experimentId === 'cell-structure') {
      const visibleOrganelles = CELL_ORGANELLES.filter((o) => cellType === 'plant' || !o.plantOnly);
      const activeOrg = visibleOrganelles.find((o) => o.id === selectedOrganelle) || visibleOrganelles[0];
      return (
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCellType('plant')}
              className={`px-4 py-2 rounded-lg text-xs font-semibold border ${cellType === 'plant' ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-white text-slate-700 border-slate-200'}`}
            >
              {pickLabel('Plant Cell', 'پودے کا خلیہ', language)}
            </button>
            <button
              type="button"
              onClick={() => {
                setCellType('animal');
                if (selectedOrganelle === 'chloroplast' || selectedOrganelle === 'cellwall') {
                  setSelectedOrganelle('nucleus');
                }
              }}
              className={`px-4 py-2 rounded-lg text-xs font-semibold border ${cellType === 'animal' ? 'bg-sky-600 text-white border-sky-600' : 'bg-white text-slate-700 border-slate-200'}`}
            >
              {pickLabel('Animal Cell', 'جانور کا خلیہ', language)}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-white border border-slate-200 rounded-xl p-4">
            <div className="flex items-center justify-center bg-slate-900 rounded-xl p-4">
              <svg viewBox="0 0 260 220" className="w-full max-w-xs h-52">
                {cellType === 'plant' ? (
                  <rect x="20" y="20" width="220" height="180" rx="22" fill="#064e3b" stroke="#34d399" strokeWidth="6" onClick={() => setSelectedOrganelle('cellwall')} className="cursor-pointer" />
                ) : (
                  <ellipse cx="130" cy="110" rx="108" ry="88" fill="#0c4a6e" stroke="#38bdf8" strokeWidth="4" />
                )}
                {/* Nucleus */}
                <circle cx="105" cy="95" r="28" fill="#7c3aed" stroke={selectedOrganelle === 'nucleus' ? '#fde047' : '#c4b5fd'} strokeWidth="2.5" onClick={() => setSelectedOrganelle('nucleus')} className="cursor-pointer" />
                {/* Vacuole */}
                <ellipse cx="170" cy="120" rx={cellType === 'plant' ? 36 : 18} ry={cellType === 'plant' ? 44 : 20} fill="#0284c7" stroke={selectedOrganelle === 'vacuole' ? '#fde047' : '#7dd3fc'} strokeWidth="2" onClick={() => setSelectedOrganelle('vacuole')} className="cursor-pointer" />
                {/* Mitochondria */}
                <ellipse cx="75" cy="155" rx="20" ry="10" fill="#ea580c" stroke={selectedOrganelle === 'mitochondria' ? '#fde047' : '#fdba74'} strokeWidth="2" onClick={() => setSelectedOrganelle('mitochondria')} className="cursor-pointer" />
                {/* Chloroplast */}
                {cellType === 'plant' && (
                  <ellipse cx="165" cy="56" rx="22" ry="11" fill="#16a34a" stroke={selectedOrganelle === 'chloroplast' ? '#fde047' : '#86efac'} strokeWidth="2" onClick={() => setSelectedOrganelle('chloroplast')} className="cursor-pointer" />
                )}
              </svg>
            </div>

            <div className="space-y-3">
              <div className="flex flex-wrap gap-1.5">
                {visibleOrganelles.map((org) => (
                  <button
                    key={org.id}
                    type="button"
                    onClick={() => setSelectedOrganelle(org.id)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border ${
                      activeOrg.id === org.id
                        ? 'bg-sky-600 text-white border-sky-600'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {language === 'ur' ? org.nameUr : org.name}
                  </button>
                ))}
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="text-sm font-bold text-slate-900">
                  {pickLabel(activeOrg.name, activeOrg.nameUr, language)}
                </div>
                {language !== 'ur' && <p className="text-xs text-slate-700 leading-relaxed">{activeOrg.role}</p>}
                {language !== 'en' && (
                  <p dir="rtl" className="font-urdu text-right text-xs text-slate-700">
                    {activeOrg.roleUr}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      );
    }

    if (experimentId === 'digestive-system') {
      const st = DIGESTIVE_STAGES[digestStageIdx] || DIGESTIVE_STAGES[0];
      return (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {DIGESTIVE_STAGES.map((stage, i) => (
              <button
                key={stage.id}
                type="button"
                onClick={() => setDigestStageIdx(i)}
                className={`p-2.5 rounded-xl border text-left text-xs transition-all ${
                  digestStageIdx === i
                    ? 'bg-sky-600 text-white border-sky-600 font-semibold'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                <div className="font-mono text-[11px] opacity-80">0{i + 1}</div>
                <div className="truncate">{language === 'ur' ? stage.nameUr : stage.name}</div>
              </button>
            ))}
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-base font-bold text-slate-900">
                {pickLabel(st.name, st.nameUr, language)}
              </h4>
              <span className="text-xs font-mono text-sky-700">pH: {st.ph}</span>
            </div>
            <div className="text-xs font-semibold text-emerald-700">
              {pickLabel(`Enzyme: ${st.enzyme}`, `انزائم: ${st.enzymeUr}`, language)}
            </div>
            {language !== 'ur' && <p className="text-sm text-slate-700 leading-relaxed">{st.action}</p>}
            {language !== 'en' && (
              <p dir="rtl" className="font-urdu text-right text-sm text-slate-700">
                {st.actionUr}
              </p>
            )}
          </div>
        </div>
      );
    }

    // DNA Structure interactive base builder
    const cycleBase = (idx: number) => {
      const order: Array<'A' | 'T' | 'C' | 'G'> = ['A', 'T', 'C', 'G'];
      setDnaStrand((prev) =>
        prev.map((b, i) => (i === idx ? order[(order.indexOf(b) + 1) % 4] : b))
      );
    };

    return (
      <div className="space-y-4">
        <div className="rounded-xl bg-slate-900 border border-slate-800 p-5 space-y-4">
          <div className="text-xs text-slate-400">
            {pickLabel(
              'Click any top nucleotide (5′ → 3′) to mutate and watch complementary hydrogen bonding update:',
              'اوپر کسی بھی بیس پر کلک کر کے تبدیلی کریں اور تکمیلی جوڑا دیکھیں:',
              language
            )}
          </div>
          <div className="grid grid-cols-8 gap-2">
            {dnaStrand.map((base, idx) => {
              const pair = base === 'A' ? 'T' : base === 'T' ? 'A' : base === 'C' ? 'G' : 'C';
              const bonds = base === 'A' || base === 'T' ? '==' : '≡';
              return (
                <div key={idx} className="flex flex-col items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => cycleBase(idx)}
                    className="w-full py-2.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-mono font-bold text-sm transition-colors"
                  >
                    {base}
                  </button>
                  <span className="font-mono text-xs text-amber-400">{bonds}</span>
                  <div className="w-full py-2.5 rounded-lg bg-emerald-700 text-white font-mono font-bold text-sm text-center">
                    {pair}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {renderVisualStage()}

      {/* Live Telemetry Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {Object.entries(snapshot.measurements).map(([k, v]) => (
          <div key={k} className="bg-white border border-slate-200 rounded-xl px-3.5 py-2.5">
            <div className="text-[11px] font-medium text-slate-500 truncate">{k}</div>
            <div className="text-sm font-bold font-mono tabular-nums text-slate-900 truncate mt-0.5">{v}</div>
          </div>
        ))}
      </div>
    </div>
  );
};
