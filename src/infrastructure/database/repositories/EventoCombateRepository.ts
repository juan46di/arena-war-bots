import type { Model } from 'mongoose';
import type { IEventoCombate } from '../../../domain/types';
import { EventoCombateModel } from '../models/EventoCombateModel';
import { RepositorioBase } from './RepositorioBase';

export class EventoCombateRepository extends RepositorioBase<IEventoCombate> {
  constructor(modelo: Model<IEventoCombate> = EventoCombateModel) {
    super(modelo);
  }

  public async buscarPorCombateId(combateId: string): Promise<IEventoCombate[]> {
    return this.buscarVarios(
      { combate_id: combateId },
      { sort: { asalto_num: 1, creado_en: 1 } }
    );
  }
}
