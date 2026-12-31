import { model, Schema, type Model } from 'mongoose';
import { EstadoSuscripcion, EventoWebhook } from '../../../domain/enums';
import type { ISuscripcion } from '../../../domain/types';

export const SuscripcionSchema = new Schema<ISuscripcion>(
  {
    suscripcion_id: { type: String, required: true },
    modulo_suscriptor: { type: String, required: true },
    callback_url: { type: String, required: true },
    eventos: {
      type: [String],
      enum: Object.values(EventoWebhook),
      required: true,
    },
    estado: {
      type: String,
      enum: Object.values(EstadoSuscripcion),
      required: true,
      default: EstadoSuscripcion.ACTIVA,
    },
    creado_en: { type: Date, required: true, default: Date.now },
  },
  {
    collection: 'suscripciones',
    versionKey: false,
  }
);

SuscripcionSchema.index({ suscripcion_id: 1 }, { unique: true });
SuscripcionSchema.index({ modulo_suscriptor: 1, callback_url: 1 });

export const SuscripcionModel: Model<ISuscripcion> = model<ISuscripcion>(
  'Suscripcion',
  SuscripcionSchema
);
