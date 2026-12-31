/**
 * Clausuras (Closures) del motor estocástico del Módulo 4.
 * Encapsulan los límites RNG y los factores de desgaste sin recurrir a
 * variables globales mutables.
 */

export const RANGO_RNG_GOLPE = { min: 0.5, max: 1.2 } as const;
export const RANGO_RNG_DEFENSA = { min: 0.3, max: 1.0 } as const;
export const FACTOR_DESGASTE_ESCUDO = 0.5;
export const FACTOR_DESGASTE_ARMA = 0.2;
export const DANO_NETO_MINIMO = 5;
export const UMBRAL_KO_PORCENTAJE = 0.25;

/**
 * Crea una función clausura que genera números en el intervalo cerrado [min, max].
 */
export function crearGeneradorRNG(
  min: number,
  max: number,
  randomFn: () => number = Math.random
): () => number {
  if (!Number.isFinite(min) || !Number.isFinite(max)) {
    throw new Error('Los límites RNG min y max deben ser números finitos.');
  }

  if (min > max) {
    throw new Error(`Rango RNG inválido: min (${min}) no puede ser mayor que max (${max}).`);
  }

  const amplitud = max - min;

  return (): number => {
    const raw = randomFn();
    if (!Number.isFinite(raw)) {
      throw new Error(`La función aleatoria devolvió un valor no finito: ${raw}`);
    }

    const normalizado = Math.min(1, Math.max(0, raw));
    return min + normalizado * amplitud;
  };
}

/**
 * Clausura para RNG de golpe en [0.5, 1.2].
 */
export function crearGeneradorRNGGolpe(randomFn: () => number = Math.random): () => number {
  return crearGeneradorRNG(RANGO_RNG_GOLPE.min, RANGO_RNG_GOLPE.max, randomFn);
}

/**
 * Clausura para RNG de defensa en [0.3, 1.0].
 */
export function crearGeneradorRNGDefensa(randomFn: () => number = Math.random): () => number {
  return crearGeneradorRNG(RANGO_RNG_DEFENSA.min, RANGO_RNG_DEFENSA.max, randomFn);
}

/**
 * Crea una función clausura que calcula el desgaste redondeado para un factor dado.
 */
export function crearCalculadoraDesgaste(factor: number): (valorBase: number) => number {
  if (!Number.isFinite(factor) || factor < 0) {
    throw new Error(`Factor de desgaste inválido: ${factor}. Debe ser un número finito >= 0.`);
  }

  return (valorBase: number): number => {
    if (!Number.isFinite(valorBase)) {
      throw new Error(`Valor base inválido para desgaste: ${valorBase}.`);
    }

    return Math.round(Math.max(0, valorBase) * factor);
  };
}

export const calcularDesgasteEscudo = crearCalculadoraDesgaste(FACTOR_DESGASTE_ESCUDO);
export const calcularDesgasteArma = crearCalculadoraDesgaste(FACTOR_DESGASTE_ARMA);
