import { model, Schema, type Model } from 'mongoose';
import { EstadoCombate, MotivoCierre, TipoPieza } from '../../../domain/enums';
import type { ICombate, IMarcador, ISnapshotPieza, ISnapshotRobot } from '../../../domain/types';

const SnapshotPiezaSchema = new Schema<ISnapshotPieza>(
  {
    pieza_id: { type: String, required: true },
    nombre: { type: String, required: false },
    tipo: {
      type: String,
      enum: Object.values(TipoPieza),
      required: true,
    },
    hp_max: { type: Number, required: true, min: 1 },
    hp_actual: { type: Number, required: true, min: 0 },
    dano: { type: Number, required: false, min: 0 },
    defensa: { type: Number, required: false, min: 0 },
    equipada: { type: Boolean, required: true, default: true },
    marcada_embargo: { type: Boolean, required: false, default: false },
  },
  { _id: false }
);

const SnapshotRobotSchema = new Schema<ISnapshotRobot>(
  {
    robot_id: { type: String, required: true },
    nombre: { type: String, required: false },
    chasis: { type: SnapshotPiezaSchema, required: true },
    armas: { type: [SnapshotPiezaSchema], required: true, default: [] },
    escudo: { type: SnapshotPiezaSchema, required: false, default: null },
    fuera_de_combate: { type: Boolean, required: false, default: false },
  },
  { _id: false }
);

const MarcadorSchema = new Schema<IMarcador>(
  {
    p1: { type: Number, required: true, default: 0, min: 0 },
    p2: { type: Number, required: true, default: 0, min: 0 },
  },
  { _id: false }
);

export const CombateSchema = new Schema<ICombate>(
  {
    combate_id: { type: String, required: true },
    jugador_p1_id: { type: String, required: true },
    jugador_p2_id: { type: String, required: true },
    robots_p1: { type: [SnapshotRobotSchema], required: true, default: [] },
    robots_p2: { type: [SnapshotRobotSchema], required: true, default: [] },
    estado: {
      type: String,
      enum: Object.values(EstadoCombate),
      required: true,
      default: EstadoCombate.EN_PROGRESO,
    },
    asalto_actual: { type: Number, required: true, default: 0, min: 0 },
    marcador: {
      type: MarcadorSchema,
      required: true,
      default: () => ({ p1: 0, p2: 0 }),
    },
    ganador_id: { type: String, required: false },
    perdedor_id: { type: String, required: false },
    motivo: {
      type: String,
      enum: Object.values(MotivoCierre),
      required: false,
    },
    iniciado_en: { type: Date, required: true, default: Date.now },
    finalizado_en: { type: Date, required: false },
  },
  {
    collection: 'combates',
    versionKey: false,
  }
);

CombateSchema.index({ combate_id: 1 }, { unique: true });
CombateSchema.index({ jugador_p1_id: 1, iniciado_en: 1 });
CombateSchema.index({ jugador_p2_id: 1, iniciado_en: 1 });

export const CombateModel: Model<ICombate> = model<ICombate>('Combate', CombateSchema);
