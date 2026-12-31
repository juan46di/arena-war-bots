import type { Model, UpdateQuery } from 'mongoose';
import type { ICombate } from '../../../domain/types';
import { CombateModel } from '../models/CombateModel';
import { RepositorioBase } from './RepositorioBase';

export class CombateRepository extends RepositorioBase<ICombate> {
  constructor(modelo: Model<ICombate> = CombateModel) {
    super(modelo);
  }

  public async buscarPorCombateId(combateId: string): Promise<ICombate | null> {
    return this.buscarUno({ combate_id: combateId });
  }

  public async buscarPorJugador(jugadorId: string): Promise<ICombate[]> {
    return this.buscarVarios(
      {
        $or: [{ jugador_p1_id: jugadorId }, { jugador_p2_id: jugadorId }],
      },
      { sort: { iniciado_en: -1 } }
    );
  }

  public async actualizarPorCombateId(
    combateId: string,
    actualizacion: UpdateQuery<ICombate>
  ): Promise<ICombate | null> {
    return this.actualizarUno({ combate_id: combateId }, actualizacion, { new: true });
  }
}
