import type { Model } from 'mongoose';
import type { ILiquidacion } from '../../../domain/types';
import { LiquidacionModel } from '../models/LiquidacionModel';
import { RepositorioBase } from './RepositorioBase';

export class LiquidacionRepository extends RepositorioBase<ILiquidacion> {
  constructor(modelo: Model<ILiquidacion> = LiquidacionModel) {
    super(modelo);
  }

  public async buscarPorCombateId(combateId: string): Promise<ILiquidacion | null> {
    return this.buscarUno({ combate_id: combateId });
  }
}
