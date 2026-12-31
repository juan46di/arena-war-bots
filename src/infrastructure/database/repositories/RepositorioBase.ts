import type {
  FilterQuery,
  Model,
  QueryOptions,
  SortOrder,
  UpdateQuery,
} from 'mongoose';

/**
 * Patrón Repository genérico: aísla la lógica de negocio del driver Mongoose.
 */
export abstract class RepositorioBase<T> {
  protected readonly modelo: Model<T>;

  constructor(modelo: Model<T>) {
    this.modelo = modelo;
  }

  public async crear(datos: Partial<T>): Promise<T> {
    const documento = await this.modelo.create(datos);
    return typeof documento.toObject === 'function' ? documento.toObject() : documento;
  }

  public async buscarUno(filtro: FilterQuery<T>): Promise<T | null> {
    return this.modelo.findOne(filtro).lean<T>().exec();
  }

  public async buscarVarios(
    filtro: FilterQuery<T> = {},
    opciones?: { sort?: Record<string, SortOrder>; limit?: number }
  ): Promise<T[]> {
    let consulta = this.modelo.find(filtro);

    if (opciones?.sort) {
      consulta = consulta.sort(opciones.sort);
    }

    if (opciones?.limit !== undefined) {
      consulta = consulta.limit(opciones.limit);
    }

    return consulta.lean<T[]>().exec();
  }

  public async actualizarUno(
    filtro: FilterQuery<T>,
    actualizacion: UpdateQuery<T>,
    opciones: QueryOptions<T> = { new: true }
  ): Promise<T | null> {
    return this.modelo.findOneAndUpdate(filtro, actualizacion, opciones).lean<T>().exec();
  }

  public async eliminarUno(filtro: FilterQuery<T>): Promise<T | null> {
    return this.modelo.findOneAndDelete(filtro).lean<T>().exec();
  }

  public async contar(filtro: FilterQuery<T> = {}): Promise<number> {
    return this.modelo.countDocuments(filtro).exec();
  }
}
