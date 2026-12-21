import { describe, expect, it } from 'vitest';
import type { Recibo } from '../../servicios/planillas.api';
import { esAvisoDeEmbargo } from './avisos-de-embargos';
import { agruparAvisos, gravedadDeAviso, recibosPorRevisar, textoDeAvisoDeRecibo } from './avisos-de-recibo';

const recibo = (id: string, nombre: string, codigos: string[]): Recibo =>
  ({
    id,
    nombreDelTrabajador: nombre,
    avisos: codigos.map((codigo) => ({ codigo, detalle: null })),
  }) as Recibo;

describe('avisos de los descuentos del finiquito', () => {
  it('cada código nuevo tiene texto propio y pide revisar', () => {
    for (const codigo of [
      'embargo_activo_en_terminacion',
      'saldo_de_deuda_sin_cubrir',
      'limite_de_voluntarios_sobre_el_tope',
    ]) {
      expect(textoDeAvisoDeRecibo(codigo)).not.toBe(codigo.replaceAll('_', ' '));
      expect(gravedadDeAviso(codigo)).toBe('revisar');
    }
  });

  it('dos embargos de una misma persona la nombran una sola vez', () => {
    const grupos = agruparAvisos([
      recibo('1', 'Ana', ['embargo_activo_en_terminacion', 'embargo_activo_en_terminacion']),
    ]);
    expect(grupos[0]?.personas).toHaveLength(1);
  });
});

describe('agruparAvisos', () => {
  const recibos = [
    recibo('1', 'Ana', ['sin_igss', 'salario_bajo_el_minimo']),
    recibo('2', 'Beto', ['salario_bajo_el_minimo']),
    recibo('3', 'Carla', []),
  ];

  it('junta por código a las personas alcanzadas', () => {
    const grupos = agruparAvisos(recibos);
    const bajo = grupos.find((g) => g.codigo === 'salario_bajo_el_minimo');
    expect(bajo?.personas.map((p) => p.nombre)).toEqual(['Ana', 'Beto']);
  });

  it('pone primero lo que hay que revisar y después lo informativo', () => {
    expect(agruparAvisos(recibos).map((g) => g.codigo)).toEqual(['salario_bajo_el_minimo', 'sin_igss']);
  });

  it('sin avisos no hay grupos', () => {
    expect(agruparAvisos([recibo('3', 'Carla', [])])).toEqual([]);
  });
});

describe('textos', () => {
  it('un código desconocido se muestra legible y cuenta como por revisar', () => {
    expect(textoDeAvisoDeRecibo('algo_nuevo')).toBe('algo nuevo');
    expect(recibosPorRevisar([recibo('1', 'Ana', ['algo_nuevo']), recibo('2', 'Beto', ['sin_igss'])])).toBe(1);
  });

  it('la suspensión sin cobertura del IGSS dice que se paga, no que se descuenta', () => {
    const texto = textoDeAvisoDeRecibo('suspension_sin_cobertura_igss');
    expect(texto).toContain('debe pagar');
    expect(texto).not.toContain('descuenta');
  });

  it('los avisos de mínimo y de DPI no mandan escribir el motivo si la empresa no lo exige', () => {
    for (const codigo of ['salario_bajo_el_minimo', 'dias_sin_dpi_excedidos']) {
      expect(textoDeAvisoDeRecibo(codigo)).toContain('solo si la empresa lo exige');
    }
  });
});

describe('avisos de embargos', () => {
  it('el mínimo desconocido y el embargo fijado sobre el tope salen destacados y antes de lo demás', () => {
    const recibos = [
      recibo('1', 'Ana', ['salario_bajo_el_minimo', 'embargo_sin_minimo_conocido']),
      recibo('2', 'Beto', ['embargo_fijado_excede_limite', 'sin_igss']),
    ];
    expect(agruparAvisos(recibos).map((g) => g.codigo)).toEqual([
      'embargo_sin_minimo_conocido',
      'embargo_fijado_excede_limite',
      'salario_bajo_el_minimo',
      'sin_igss',
    ]);
    expect(gravedadDeAviso('embargo_sin_minimo_conocido')).toBe('destacado');
  });

  it('un aviso destacado cuenta como por revisar y dice qué hacer', () => {
    expect(recibosPorRevisar([recibo('1', 'Ana', ['embargo_sin_minimo_conocido'])])).toBe(1);
    expect(textoDeAvisoDeRecibo('embargo_sin_minimo_conocido')).toContain('Complete la localidad');
  });

  it('reconoce los códigos de embargos y no los demás', () => {
    expect(esAvisoDeEmbargo('embargo_sin_margen')).toBe(true);
    expect(esAvisoDeEmbargo('sin_igss')).toBe(false);
  });
});

describe('avisos de la liquidación', () => {
  it('los tres avisos de §26.6 tienen su texto y piden revisar', () => {
    const codigos = [
      'prestacion_mensualizada_riesgo_salarial',
      'prestacion_por_condicion_por_revisar',
      'posible_contrato_indefinido',
    ];
    for (const codigo of codigos) {
      expect(textoDeAvisoDeRecibo(codigo)).not.toBe(codigo.replaceAll('_', ' '));
      expect(gravedadDeAviso(codigo)).toBe('revisar');
    }
  });

  it('el aviso de que hay prestaciones fuera del documento solo informa', () => {
    expect(gravedadDeAviso('prestaciones_fuera_de_este_documento')).toBe('informativo');
  });
});

describe('aviso del saldo que el finiquito no descontó', () => {
  const texto = (clase?: string, causa?: string) => textoDeAvisoDeRecibo('saldo_de_deuda_sin_cubrir', { clase, causa });

  it('dice la clase del saldo y por qué quedó', () => {
    expect(texto('deuda_con_el_patrono', 'limite_legal')).toContain('una deuda con el patrono');
    expect(texto('deuda_con_el_patrono', 'limite_legal')).toContain('la ley limita');
    expect(texto('anticipo', 'sin_disponible')).toContain('No había más disponible');
    expect(texto('anticipo', 'conservado_por_la_empresa')).toContain('en una relación posterior');
  });

  it('dice cuándo no se tocó el aguinaldo ni el Bono 14 y cuándo no se sabe el monto', () => {
    expect(texto('anticipo', 'sin_autorizacion_aguinaldo_bono14')).toContain(
      'No se descontó del aguinaldo ni del Bono 14.',
    );
    expect(texto('prestamo_de_tercero', 'monto_desconocido')).toContain('sin monto total');
  });

  it('en un préstamo de tercero aclara que no es una obligación con el patrono', () => {
    expect(texto('prestamo_de_tercero', 'limite_legal')).toContain('con ese tercero, no con el patrono');
  });

  it('sin clase (un recibo viejo) usa el texto general', () => {
    expect(texto()).toBe(textoDeAvisoDeRecibo('saldo_de_deuda_sin_cubrir'));
  });

  it('el aviso de que no se pudo comparar el salario con el mínimo sigue destacado', () => {
    expect(textoDeAvisoDeRecibo('embargo_sin_minimo_conocido')).toContain('por hora o a destajo');
    expect(gravedadDeAviso('embargo_sin_minimo_conocido')).toBe('destacado');
  });

  it('el piso con jornada supuesta y el ajuste reducido al límite legal tienen su texto', () => {
    expect(textoDeAvisoDeRecibo('jornada_supuesta_en_el_piso')).toContain('8 horas');
    expect(textoDeAvisoDeRecibo('ajuste_reducido_al_limite_legal')).toContain('se redujo al límite');
    expect(gravedadDeAviso('ajuste_reducido_al_limite_legal')).toBe('revisar');
  });
});
