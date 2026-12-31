import { describe, expect, it } from 'vitest';
import {
  calcularDesgasteArma,
  calcularDesgasteEscudo,
  crearCalculadoraDesgaste,
  crearGeneradorRNG,
  crearGeneradorRNGDefensa,
  crearGeneradorRNGGolpe,
  RANGO_RNG_DEFENSA,
  RANGO_RNG_GOLPE,
} from '../../src/domain/engine';

describe('Clausuras de RNG', () => {
  it('respeta los extremos exactos [0.5, 1.2] para golpe y [0.3, 1.0] para defensa', () => {
    const golpeMin = crearGeneradorRNGGolpe(() => 0);
    const golpeMax = crearGeneradorRNGGolpe(() => 1);
    const defensaMin = crearGeneradorRNGDefensa(() => 0);
    const defensaMax = crearGeneradorRNGDefensa(() => 1);

    expect(golpeMin()).toBeCloseTo(RANGO_RNG_GOLPE.min, 10);
    expect(golpeMax()).toBeCloseTo(RANGO_RNG_GOLPE.max, 10);
    expect(defensaMin()).toBeCloseTo(RANGO_RNG_DEFENSA.min, 10);
    expect(defensaMax()).toBeCloseTo(RANGO_RNG_DEFENSA.max, 10);
  });

  it('mantiene 1000 muestras dentro de los rangos oficiales', () => {
    const rngGolpe = crearGeneradorRNGGolpe();
    const rngDefensa = crearGeneradorRNGDefensa();

    for (let i = 0; i < 1000; i += 1) {
      const g = rngGolpe();
      const d = rngDefensa();

      expect(g).toBeGreaterThanOrEqual(0.5);
      expect(g).toBeLessThanOrEqual(1.2);
      expect(d).toBeGreaterThanOrEqual(0.3);
      expect(d).toBeLessThanOrEqual(1.0);
    }
  });

  it('acota defensivamente valores fuera de [0, 1] y falla con no finitos o rangos inválidos', () => {
    const rngBajo = crearGeneradorRNG(0.5, 1.2, () => -0.5);
    const rngAlto = crearGeneradorRNG(0.5, 1.2, () => 1.8);
    expect(rngBajo()).toBe(0.5);
    expect(rngAlto()).toBe(1.2);

    const rngNaN = crearGeneradorRNG(0.5, 1.2, () => Number.NaN);
    expect(() => rngNaN()).toThrow();
    expect(() => crearGeneradorRNG(1.2, 0.5)).toThrow();
    expect(() => crearGeneradorRNG(Number.NaN, 1)).toThrow();
    expect(() => crearGeneradorRNG(0, Number.POSITIVE_INFINITY)).toThrow();
  });

  it('crea clausuras independientes sin compartir estado', () => {
    let valorA = 0;
    let valorB = 1;
    const rngA = crearGeneradorRNG(0.5, 1.2, () => valorA);
    const rngB = crearGeneradorRNG(0.3, 1.0, () => valorB);

    expect(rngA()).toBe(0.5);
    expect(rngB()).toBe(1.0);

    valorA = 0.5;
    expect(rngA()).toBeCloseTo(0.85, 10);
    expect(rngB()).toBe(1.0);
  });
});

describe('Clausuras de desgaste', () => {
  it('calcula desgaste de escudo (0.5) y arma (0.2) usando Math.round', () => {
    expect(calcularDesgasteEscudo(11)).toBe(6); // round(5.5) = 6
    expect(calcularDesgasteEscudo(20)).toBe(10);
    expect(calcularDesgasteEscudo(0)).toBe(0);

    expect(calcularDesgasteArma(17)).toBe(3); // round(3.4) = 3
    expect(calcularDesgasteArma(18)).toBe(4); // round(3.6) = 4
    expect(calcularDesgasteArma(25)).toBe(5);
  });

  it('trata valores base negativos como 0 y rechaza factores inválidos', () => {
    const desgasteCustom = crearCalculadoraDesgaste(0.25);
    expect(desgasteCustom(-10)).toBe(0);
    expect(desgasteCustom(10)).toBe(3);

    expect(() => crearCalculadoraDesgaste(-0.1)).toThrow();
    expect(() => crearCalculadoraDesgaste(Number.NaN)).toThrow();
  });
});
