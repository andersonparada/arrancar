import { describe, expect, it } from 'vitest';
import type {
  DatosFiscalesDeEmpresa,
  DatosFiscalesDeProveedor,
  VigenciaFiscal,
} from '../servicios/libro-de-compras.api';
import {
  conRegimenDeIsr,
  conRegimenDeIva,
  conTipoDePersona,
  contextoFiscalDe,
  contextoSinGuardar,
  detallesDeEmpresa,
  fiscalesDeEmpresaDesde,
  fiscalesDeEmpresaPorOmision,
  haceFaltaPreguntarLaContabilidad,
} from './datos-fiscales-de-empresa';
import { esRegimenDerogado } from './propuesta-fiscal-de-empresa';
import {
  conCambioDeRegimen,
  detallesDeProveedor,
  fiscalesDeProveedorDesde,
  fiscalesDeProveedorPorOmision,
  REGIMENES_DEROGADOS,
  regimenesDeIsrPosibles,
  regimenIsrPropuesto,
  retencionesPropuestas,
  retencionesQueAplican,
  retencionesSonLasPropuestas,
} from './datos-fiscales-de-proveedor';

const dtoDeEmpresa = (cambios: Partial<DatosFiscalesDeEmpresa> = {}): DatosFiscalesDeEmpresa => ({
  empresaId: 'e1',
  guardado: true,
  vigenteDesde: null,
  tipoDePersona: 'juridica',
  regimenIva: 'general',
  regimenIsr: 'utilidades',
  agenteDeRetencionIva: 'ninguno',
  esAgenteDeRetencionIsr: true,
  historial: [],
  ...cambios,
});

/** El formulario con el régimen general ya escogido (nada lo supone: lo escoge quien lo llena). */
const generalSinPersona = () => conRegimenDeIva(fiscalesDeEmpresaPorOmision(), 'general');

describe('datos fiscales de la empresa', () => {
  it('una empresa nueva no tiene persona ni régimen supuestos, ni agente de retención, ni vigencia escogida', () => {
    expect(fiscalesDeEmpresaPorOmision()).toEqual({
      tipoDePersona: null,
      regimenIva: null,
      regimenIsr: null,
      agenteDeRetencionIva: 'ninguno',
      esAgenteDeRetencionIsr: undefined,
      vigenteDesde: undefined,
    });
  });

  it('si nada está guardado no usa el «general» que trae el servidor: parte sin régimen', () => {
    const sinGuardar = dtoDeEmpresa({ guardado: false, tipoDePersona: null });
    expect(fiscalesDeEmpresaDesde(sinGuardar)).toEqual(fiscalesDeEmpresaPorOmision());
  });

  it('sin régimen escogido no propone ISR ni pregunta por la contabilidad', () => {
    const individual = conTipoDePersona(fiscalesDeEmpresaPorOmision(), 'individual');
    expect(individual).toMatchObject({ regimenIva: null, regimenIsr: null, esAgenteDeRetencionIsr: undefined });
    expect(haceFaltaPreguntarLaContabilidad(individual)).toBe(false);
  });

  it('los regímenes derogados se reconocen; sin régimen no hay nada que avisar', () => {
    expect(esRegimenDerogado('contribuyente_agropecuario')).toBe(true);
    expect(esRegimenDerogado('pequeno_contribuyente_electronico')).toBe(true);
    expect(esRegimenDerogado('general')).toBe(false);
    expect(esRegimenDerogado(null)).toBe(false);
  });

  it('al pasar del servidor al formulario deja fuera el historial y no manda vigencia', () => {
    const formulario = fiscalesDeEmpresaDesde(dtoDeEmpresa({ vigenteDesde: '2026-03-01' }));
    expect(formulario).toEqual({
      tipoDePersona: 'juridica',
      regimenIva: 'general',
      regimenIsr: 'utilidades',
      agenteDeRetencionIva: 'ninguno',
      esAgenteDeRetencionIsr: true,
      vigenteDesde: undefined,
    });
  });

  it('fuera del régimen general quita el agente de IVA y el ISR no aplica', () => {
    const agente = { ...generalSinPersona(), agenteDeRetencionIva: 'exportador' as const };
    const pequeno = conRegimenDeIva(agente, 'pequeno_contribuyente');
    expect(pequeno.agenteDeRetencionIva).toBe('ninguno');
    expect(pequeno.regimenIsr).toBeNull();
    expect(conRegimenDeIva(agente, 'general').agenteDeRetencionIva).toBe('exportador');
  });

  it('jurídica que pasa de general a no afiliado no arrastra «utilidades»: propone exento', () => {
    const general = conTipoDePersona(generalSinPersona(), 'juridica');
    expect(conRegimenDeIva(general, 'general').regimenIsr).toBe('utilidades');
    expect(conRegimenDeIva(general, 'no_afiliado').regimenIsr).toBe('exento');
    const individual = conTipoDePersona(generalSinPersona(), 'individual');
    expect(conRegimenDeIva(individual, 'no_afiliado').regimenIsr).toBeNull();
  });

  it('al escoger la persona aplica la propuesta', () => {
    const individual = conRegimenDeIva(conTipoDePersona(generalSinPersona(), 'individual'), 'primario_pecuario');
    expect(individual).toMatchObject({ regimenIsr: null, esAgenteDeRetencionIsr: false });
    expect(conTipoDePersona(individual, 'juridica').esAgenteDeRetencionIsr).toBe(true);
  });

  it('persona individual en el opcional simplificado: hay que preguntar si lleva contabilidad', () => {
    const base = conTipoDePersona(generalSinPersona(), 'individual');
    expect(haceFaltaPreguntarLaContabilidad(base)).toBe(false);
    const simplificado = conRegimenDeIsr(base, 'opcional_simplificado');
    expect(simplificado.esAgenteDeRetencionIsr).toBeUndefined();
    expect(haceFaltaPreguntarLaContabilidad(simplificado)).toBe(true);
  });

  it('una persona individual no queda exenta: al cambiar de jurídica a individual vuelve a utilidades', () => {
    const exenta = conRegimenDeIsr(conTipoDePersona(generalSinPersona(), 'juridica'), 'exento');
    expect(exenta.regimenIsr).toBe('exento');
    expect(conTipoDePersona(exenta, 'individual').regimenIsr).toBe('utilidades');
  });

  it('el contexto dice si ya había datos y si lo que rige hoy tiene facturas', () => {
    const vigencia = { vigenteHasta: null, conDocumentos: true } as VigenciaFiscal;
    expect(contextoFiscalDe(dtoDeEmpresa({ historial: [vigencia] }))).toEqual({ guardado: true, hayFacturasHoy: true });
    expect(contextoFiscalDe(dtoDeEmpresa({ guardado: false })).hayFacturasHoy).toBe(false);
    expect(contextoSinGuardar().guardado).toBe(false);
  });

  it('la ficha usa nombres legibles', () => {
    const detalles = detallesDeEmpresa(fiscalesDeEmpresaDesde(dtoDeEmpresa()));
    expect(detalles.map((d) => d.valor)).toEqual([
      'Persona jurídica (sociedad, asociación…)',
      'General',
      'Sobre las utilidades',
      'Ninguno',
      'Sí',
    ]);
  });

  it('en la ficha, sin régimen escogido no inventa uno', () => {
    expect(detallesDeEmpresa(fiscalesDeEmpresaPorOmision())[1]?.valor).toBe('—');
  });

  it('en la ficha, sin ISR dice que no aplica', () => {
    const pequeno = fiscalesDeEmpresaDesde(dtoDeEmpresa({ regimenIva: 'pequeno_contribuyente', regimenIsr: null }));
    expect(detallesDeEmpresa(pequeno)[2]?.valor).toBe('No aplica');
  });
});

describe('datos fiscales del proveedor', () => {
  const omision = fiscalesDeProveedorPorOmision();

  it('sin datos guardados es general sobre utilidades y se le retiene el IVA', () => {
    expect(omision).toEqual({
      regimenIva: 'general',
      regimenIsr: 'utilidades',
      esAgenteDeRetencionIva: false,
      seLeRetieneIva: true,
      seLeRetieneIsr: false,
      seLeRetieneIvaPequenoContribuyente: false,
    });
  });

  it('propone las retenciones según el régimen', () => {
    const base = { regimenIva: 'general', esAgenteDeRetencionIva: true, regimenIsr: 'opcional_simplificado' } as const;
    expect(retencionesPropuestas(base)).toEqual({
      seLeRetieneIva: false,
      seLeRetieneIsr: true,
      seLeRetieneIvaPequenoContribuyente: false,
    });
  });

  it('el régimen de ISR propuesto sigue al de IVA', () => {
    expect(regimenIsrPropuesto('general')).toBe('utilidades');
    expect(regimenIsrPropuesto('general', 'exento')).toBe('exento');
    expect(regimenIsrPropuesto('no_domiciliado')).toBe('no_domiciliado');
    expect(regimenIsrPropuesto('primario', 'utilidades')).toBeNull();
  });

  it('al ser pequeño contribuyente quita el ISR y el agente, y propone su retención', () => {
    const agente = { ...omision, esAgenteDeRetencionIva: true, seLeRetieneIva: false };
    expect(conCambioDeRegimen(agente, { regimenIva: 'pequeno_contribuyente' })).toEqual({
      regimenIva: 'pequeno_contribuyente',
      regimenIsr: null,
      esAgenteDeRetencionIva: false,
      seLeRetieneIva: false,
      seLeRetieneIsr: false,
      seLeRetieneIvaPequenoContribuyente: true,
    });
  });

  it.each(['primario', 'pecuario', 'sin_inscripcion', 'pequeno_contribuyente_electronico'] as const)(
    '%s no tiene ISR aparte ni se le retiene nada',
    (regimenIva) => {
      const cambiado = conCambioDeRegimen(omision, { regimenIva });
      expect(cambiado).toMatchObject({ regimenIsr: null, seLeRetieneIva: false, seLeRetieneIsr: false });
      expect(cambiado.seLeRetieneIvaPequenoContribuyente).toBe(false);
    },
  );

  it('el no domiciliado lleva su régimen de ISR', () => {
    expect(conCambioDeRegimen(omision, { regimenIva: 'no_domiciliado' })).toMatchObject({
      regimenIsr: 'no_domiciliado',
      seLeRetieneIva: false,
    });
  });

  it('quien vuelve al régimen general regresa a «sobre las utilidades»', () => {
    const pequeno = conCambioDeRegimen(omision, { regimenIva: 'pequeno_contribuyente' });
    expect(conCambioDeRegimen(pequeno, { regimenIva: 'general' })).toEqual(omision);
  });

  it('cambiar el régimen de ISR vuelve a proponer la retención del ISR', () => {
    const simplificado = conCambioDeRegimen(omision, { regimenIsr: 'opcional_simplificado' });
    expect(simplificado.seLeRetieneIsr).toBe(true);
    expect(conCambioDeRegimen(simplificado, { regimenIsr: 'exento' }).seLeRetieneIsr).toBe(false);
  });

  it('marcar agente de retención propone no retenerle el IVA, y solo el general puede serlo', () => {
    expect(conCambioDeRegimen(omision, { esAgenteDeRetencionIva: true }).seLeRetieneIva).toBe(false);
    expect(conCambioDeRegimen(omision, { regimenIva: 'primario', esAgenteDeRetencionIva: true })).toMatchObject({
      esAgenteDeRetencionIva: false,
    });
  });

  it('solo el régimen general escoge el ISR', () => {
    expect(regimenesDeIsrPosibles('general')).toEqual(['exento', 'opcional_simplificado', 'utilidades']);
    expect(regimenesDeIsrPosibles('no_domiciliado')).toEqual(['no_domiciliado']);
    expect(regimenesDeIsrPosibles('pecuario')).toEqual([null]);
  });

  it('dice qué retenciones aplican y cuáles se bloquean', () => {
    expect(retencionesQueAplican(omision)).toEqual({ iva: true, isr: true, ivaPequenoContribuyente: false });
    const primario = conCambioDeRegimen(omision, { regimenIva: 'primario' });
    expect(retencionesQueAplican(primario)).toEqual({ iva: false, isr: false, ivaPequenoContribuyente: false });
  });

  it('detecta las retenciones que el usuario ajustó a mano', () => {
    expect(retencionesSonLasPropuestas(omision)).toBe(true);
    expect(retencionesSonLasPropuestas({ ...omision, seLeRetieneIva: false })).toBe(false);
  });

  it('al pasar del servidor al formulario deja fuera el id y la marca de guardado', () => {
    const dto: DatosFiscalesDeProveedor = { proveedorId: 'p1', guardado: true, ...omision };
    expect(fiscalesDeProveedorDesde(dto)).toEqual(omision);
  });

  it('la ficha muestra el régimen y solo las retenciones que aplican', () => {
    const pequeno = conCambioDeRegimen(omision, { regimenIva: 'pequeno_contribuyente' });
    const etiquetas = detallesDeProveedor(pequeno).map((d) => d.etiqueta);
    expect(detallesDeProveedor(pequeno)[0]).toEqual({ etiqueta: 'Régimen de IVA', valor: 'Pequeño contribuyente' });
    expect(etiquetas).toContain('Se le retiene el IVA de pequeño contribuyente');
    expect(etiquetas).not.toContain('Se le retiene el ISR');
    expect(detallesDeProveedor(pequeno).find((d) => d.etiqueta === 'Régimen de ISR')?.valor).toBe('No aplica');
  });

  it('los regímenes derogados se reconocen', () => {
    expect(REGIMENES_DEROGADOS).toContain('contribuyente_agropecuario');
    expect(REGIMENES_DEROGADOS).not.toContain('general');
  });
});
