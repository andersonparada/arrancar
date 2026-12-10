import { describe, expect, it } from 'vitest';
import type { DatosDeRelacion } from './datos-de-relacion.js';
import { DescripcionDelHechoRequerida, TrabajadorInvalido } from './errores-de-trabajador.js';
import { validarDatosDeRelacion } from './reglas-de-relacion.js';

const indefinida = (cambios: Partial<DatosDeRelacion> = {}): DatosDeRelacion => ({
  fechaDeInicio: '2026-03-02',
  antiguedadDesde: '2026-03-02',
  tipoDeContrato: 'indefinido',
  modalidadDelPlazo: null,
  descripcionDelHecho: null,
  fechaDeFinEstimada: null,
  contratoEscrito: false,
  fechaDeCelebracion: null,
  fechaDeEnvioADgt: null,
  constanciaVerbalEntregadaEn: null,
  observaciones: null,
  ...cambios,
});

const porHecho = (cambios: Partial<DatosDeRelacion> = {}) =>
  indefinida({
    tipoDeContrato: 'plazo_fijo',
    modalidadDelPlazo: 'hecho',
    descripcionDelHecho: 'Fin de la cosecha de tabaco 2026',
    fechaDeFinEstimada: '2026-07-31',
    ...cambios,
  });

describe('validación de los datos de una relación', () => {
  it('acepta una relación indefinida y un plazo fijo por hecho', () => {
    expect(() => validarDatosDeRelacion(indefinida())).not.toThrow();
    expect(validarDatosDeRelacion(porHecho()).descripcionDelHecho).toBe('Fin de la cosecha de tabaco 2026');
  });

  it('la modalidad por hecho pide su descripción de 10 a 300 letras', () => {
    expect(() => validarDatosDeRelacion(porHecho({ descripcionDelHecho: null }))).toThrow(DescripcionDelHechoRequerida);
    expect(() => validarDatosDeRelacion(porHecho({ descripcionDelHecho: 'corta' }))).toThrow(
      DescripcionDelHechoRequerida,
    );
    expect(() => validarDatosDeRelacion(porHecho({ descripcionDelHecho: 'x'.repeat(301) }))).toThrow(
      TrabajadorInvalido,
    );
  });

  it('solo el plazo fijo lleva modalidad y solo la modalidad por hecho lleva descripción', () => {
    expect(() => validarDatosDeRelacion(indefinida({ modalidadDelPlazo: 'fecha' }))).toThrow(TrabajadorInvalido);
    expect(() => validarDatosDeRelacion(porHecho({ modalidadDelPlazo: 'fecha' }))).toThrow(TrabajadorInvalido);
    expect(() => validarDatosDeRelacion(porHecho({ modalidadDelPlazo: null }))).toThrow(TrabajadorInvalido);
  });

  it('la antigüedad no es posterior al inicio', () => {
    expect(() => validarDatosDeRelacion(indefinida({ antiguedadDesde: '2026-03-03' }))).toThrow(TrabajadorInvalido);
    expect(() => validarDatosDeRelacion(indefinida({ antiguedadDesde: '2024-01-01' }))).not.toThrow();
  });

  it('un contrato escrito lleva su celebración y se envía a la DGT; el verbal lleva su constancia', () => {
    const escrito = { contratoEscrito: true, fechaDeCelebracion: '2026-03-02' };

    expect(() => validarDatosDeRelacion(indefinida(escrito))).not.toThrow();
    expect(() => validarDatosDeRelacion(indefinida({ contratoEscrito: true }))).toThrow(TrabajadorInvalido);
    expect(() => validarDatosDeRelacion(indefinida({ ...escrito, fechaDeEnvioADgt: '2026-03-10' }))).not.toThrow();
    expect(() => validarDatosDeRelacion(indefinida({ fechaDeEnvioADgt: '2026-03-10' }))).toThrow(TrabajadorInvalido);
    expect(() => validarDatosDeRelacion(indefinida({ constanciaVerbalEntregadaEn: '2026-03-05' }))).not.toThrow();
    expect(() => validarDatosDeRelacion(indefinida({ ...escrito, constanciaVerbalEntregadaEn: '2026-03-05' }))).toThrow(
      TrabajadorInvalido,
    );
  });
});
