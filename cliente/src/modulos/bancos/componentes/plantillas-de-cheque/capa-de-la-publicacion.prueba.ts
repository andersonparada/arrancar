import { describe, expect, it } from 'vitest';
import ventana from './VentanaDePublicacion.vue?raw';
import medidas from '../formatos-de-cheque/CamposDeMedidasDelFormato.vue?raw';

describe('capa de la publicación de una base de soporte', () => {
  it('publica con la capa «base», sin la leyenda de ajustes de cuenta', () => {
    expect(ventana).toMatch(/<CamposDeMedidasDelFormato[^>]*capa="base"/);
  });

  it('las medidas exigen indicar la capa para que no se asuma la de cuenta', () => {
    expect(medidas).toMatch(/capa: Capa;/);
    expect(medidas).not.toMatch(/capa: 'cuenta'/);
  });
});
