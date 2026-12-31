import type { Model } from 'mongoose';
import { EstadoSuscripcion, type EventoWebhook } from '../../../domain/enums';
import type { ISuscripcion } from '../../../domain/types';
import { SuscripcionModel } from '../models/SuscripcionModel';
import { RepositorioBase } from './RepositorioBase';

export class SuscripcionRepository extends RepositorioBase<ISuscripcion> {
  constructor(modelo: Model<ISuscripcion> = SuscripcionModel) {
    super(modelo);
  }

  public async buscarActivasPorEvento(evento: EventoWebhook): Promise<ISuscripcion[]> {
    return this.buscarVarios({
      estado: EstadoSuscripcion.ACTIVA,
      eventos: evento,
    });
  }
}
