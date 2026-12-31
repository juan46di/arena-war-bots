import { model, Schema, type Model } from 'mongoose';
import type { IEventoCombate } from '../../../domain/types';

export const EventoCombateSchema = new Schema<IEventoCombate>(
  {
    combate_id: { type: String, required: true },
    asalto_num: { type: Number, required: true, min: 1 },
    tipo_accion: { type: String, required: false },
    dano_p1: { type: Number, required: true, min: 0 },
    dano_p2: { type: Number, required: true, min: 0 },
    hp_restante_p1: { type: Number, required: true, min: 0 },
    hp_restante_p2: { type: Number, required: true, min: 0 },
    rng_golpe: { type: Number, required: true },
    rng_defensa: { type: Number, required: true },
    creado_en: { type: Date, required: true, default: Date.now },
  },
  {
    collection: 'eventos_combate',
    versionKey: false,
  }
);

EventoCombateSchema.index({ combate_id: 1, asalto_num: 1, creado_en: 1 });

export const EventoCombateModel: Model<IEventoCombate> = model<IEventoCombate>(
  'EventoCombate',
  EventoCombateSchema
);
