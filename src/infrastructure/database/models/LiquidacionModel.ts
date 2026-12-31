import { model, Schema, type Model } from 'mongoose';
import { EstadoLiquidacion } from '../../../domain/enums';
import type { ILiquidacion } from '../../../domain/types';

export const LiquidacionSchema = new Schema<ILiquidacion>(
  {
    combate_id: { type: String, required: true },
    ganador_id: { type: String, required: true },
    perdedor_id: { type: String, required: true },
    premio_ganador: { type: Number, required: true, default: 300, min: 0 },
    premio_participante: { type: Number, required: true, default: 100, min: 0 },
    estado: {
      type: String,
      enum: Object.values(EstadoLiquidacion),
      required: true,
      default: EstadoLiquidacion.PENDIENTE,
    },
    creado_en: { type: Date, required: true, default: Date.now },
    actualizado_en: { type: Date, required: true, default: Date.now },
  },
  {
    collection: 'liquidaciones',
    versionKey: false,
  }
);

// Índice único obligatorio para evitar dobles liquidaciones del mismo combate
LiquidacionSchema.index({ combate_id: 1 }, { unique: true });

export const LiquidacionModel: Model<ILiquidacion> = model<ILiquidacion>(
  'Liquidacion',
  LiquidacionSchema
);
