import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { LoteEnLista } from '../../servicios/lotes.api';
import type { ReproduccionDeLaHembra } from '../../servicios/reproduccion.api';
import { camadaPorDestetar, cifrasParaMostrar, detalleDeCamada, textoDelDestete } from './detalles-de-camada';
import { camadaNueva, datosDeCamada, type EdicionDeCamada } from './edicion-de-camada';
import {
  avisoDeLechonesSinMuerte,
  datosDeDesteteDeCamada,
  desteteDeCamadaNuevo,
  destinosDelDestete,
  resumenDelDestete,
  type EdicionDeDesteteDeCamada,
} from './edicion-de-destete-de-camada';
import {
  fincaYDuenoDelLote,
  loteDeLechonesPropuesto,
  loteUnico,
  lotesParaLaCamada,
  loteParaLosLechones,
  type FincaYDueno,
} from './lotes-de-camada';
import { alTraerLosLotes, origenesDelDestete } from './origen-del-destete';
import { opcionesDeTipoDeServicio } from './textos-de-reproduccion';

const HOY = '2026-05-25';
const cerda = { id: 'c1', rotulo: 'C-12' };
const contexto = { clave: 'k', unidad: 'lb' as const, hoy: HOY };

const lote = (id: string, cambios: Partial<LoteEnLista> = {}) =>
  ({
    id,
    nombre: `Lote ${id}`,
    especie: 'porcino',
    manejo: 'por_cabezas',
    estado: 'abierto',
    localidadId: 'finca',
    propiedad: 'propio',
    propietarioId: null,
    propietario: null,
    porcentajePropio: null,
    ...cambios,
  }) as LoteEnLista;

const DUENO: FincaYDueno = {
  localidadId: 'finca',
  propiedad: 'propio',
  propietarioId: null,
  propietario: null,
  porcentajePropio: null,
};

const parto = (cambios: Partial<EdicionDeCamada>): EdicionDeCamada => ({ ...camadaNueva(cerda, HOY), ...cambios });

describe('lotes que pueden recibir una camada', () => {
  it('solo los de cerdos por cabezas, abiertos, de la finca y del mismo dueño', () => {
    const lotes = [
      lote('a'),
      lote('otra-finca', { localidadId: 'x' }),
      lote('ovejas', { especie: 'ovino' }),
      lote('cerrado', { estado: 'cerrado' }),
      lote('ajeno', { propiedad: 'de_tercero', propietario: 'Juan' }),
    ];
    expect(lotesParaLaCamada(DUENO, lotes).map((l) => l.id)).toEqual(['a']);
    expect(loteUnico([lote('a')])).toBe('a');
    expect(loteUnico([lote('a'), lote('b')])).toBeNull();
  });

  it('no deja elegido un lote de engorde para los lechones', () => {
    expect(loteDeLechonesPropuesto([lote('a', { finalidad: 'cria' })])).toBe('a');
    expect(loteDeLechonesPropuesto([lote('e', { finalidad: 'engorde' })])).toBeNull();
  });

  it('el lote nuevo se propone de cerdos, por cabezas y en la finca de la cerda', () => {
    expect(loteParaLosLechones(DUENO, 'C-12', HOY)).toMatchObject({
      especie: 'porcino',
      manejo: 'por_cabezas',
      localidadId: 'finca',
      codigo: 'C-12-260525',
      fechaDeInicio: HOY,
    });
  });
});

describe('parto de una cerda', () => {
  it('con solo los nacidos vivos y el lote basta; el peso va en kilos', () => {
    const resultado = datosDeCamada(parto({ criasVivas: '12', loteId: 'a', pesoTotalKg: '38' }), contexto);
    expect(resultado).toMatchObject({
      datos: { madreId: 'c1', criasVivas: 12, criasMuertas: 0, loteId: 'a', pesoTotalKg: '17.24' },
    });
  });

  it('pide cuántos nacieron y, si hubo vivos, el lote', () => {
    expect(datosDeCamada(parto({}), contexto)).toHaveProperty('errores.criasVivas');
    expect(datosDeCamada(parto({ criasVivas: '8' }), contexto)).toHaveProperty('errores.loteId');
    expect(datosDeCamada(parto({ criasVivas: '8.5', loteId: 'a' }), contexto)).toHaveProperty('errores.criasVivas');
  });

  it('sin vivos no viajan lote ni peso', () => {
    const resultado = datosDeCamada(parto({ criasVivas: '0', criasMuertas: '2', loteId: 'a' }), contexto);
    expect(resultado).toMatchObject({ datos: { loteId: null, pesoTotalKg: null, criasMuertas: 2 } });
  });
});

const CAMADA = { partoId: 'p', madre: cerda, nacidosVivos: 12, loteId: 'a' };
const destete = (cambios: Partial<EdicionDeDesteteDeCamada>): EdicionDeDesteteDeCamada => ({
  ...desteteDeCamadaNuevo(CAMADA, null, HOY),
  lotes: [lote('a'), lote('b'), lote('x', { localidadId: 'otra' })],
  ...cambios,
});

describe('destete de una camada', () => {
  it('propone quedarse en el mismo lote y ofrece los de la misma finca', () => {
    expect(destinosDelDestete(destete({})).map((d) => d.valor)).toEqual(['a', 'b']);
    expect(datosDeDesteteDeCamada(destete({ cabezas: '10' }), contexto)).toMatchObject({
      datos: { cabezas: 10, loteDeOrigenId: 'a', loteDeDestinoId: 'a', sinDestetados: null },
    });
  });

  it('con cero pide qué pasó y no manda lotes', () => {
    expect(datosDeDesteteDeCamada(destete({ cabezas: '0' }), contexto)).toHaveProperty('errores.sinDestetados');
    const vendidos = destete({ cabezas: '0', sinDestetados: 'vendidos_o_pasados' });
    expect(datosDeDesteteDeCamada(vendidos, contexto)).toMatchObject({
      datos: { sinDestetados: 'vendidos_o_pasados', loteDeOrigenId: null, loteDeDestinoId: null },
    });
  });

  it('conserva el día y el destino de la cerda anterior, y si el destino no vale se quedan', () => {
    const otra = desteteDeCamadaNuevo(CAMADA, { fecha: '2026-05-20', loteDeDestinoId: 'b' }, HOY);
    expect(otra).toMatchObject({ fecha: '2026-05-20', loteDeDestinoId: 'b' });
    const resultado = datosDeDesteteDeCamada(destete({ cabezas: '1', loteDeDestinoId: 'x' }), contexto);
    expect(resultado).toMatchObject({ datos: { loteDeDestinoId: 'a' } });
  });

  it('dice lo que va a pasar antes de guardar', () => {
    expect(resumenDelDestete(destete({ cabezas: '10', loteDeDestinoId: 'b' }))).toBe(
      'Se destetan 10 lechones de C-12 y quedan en «Lote b».',
    );
    expect(resumenDelDestete(destete({ cabezas: '' }))).toBe('');
  });
});

const CERDA_DEL_LOTE = fincaYDuenoDelLote(lote('a'));

describe('destete cuando el lote donde nacieron no sale', () => {
  const alTraer = (ids: string[], falta: 'cerrado' | 'sin_acceso' | null = ids.includes('a') ? null : 'cerrado') => {
    const edicion = destete({ cabezas: '10' });
    const traido = { lotes: ids.map((id) => lote(id)), cerda: CERDA_DEL_LOTE, falta };
    return { ...edicion, ...alTraerLosLotes(edicion, traido) };
  };

  it('propone el único lote de cerdos que haya, como origen y destino', () => {
    expect(datosDeDesteteDeCamada(alTraer(['b']), contexto)).toMatchObject({
      datos: { loteDeOrigenId: 'b', loteDeDestinoId: 'b' },
    });
  });

  it('con varios pide elegirlo y no anuncia destino', () => {
    const edicion = alTraer(['b', 'c']);
    expect(edicion).toMatchObject({ origenFalta: 'cerrado', loteDeOrigenId: null });
    expect(datosDeDesteteDeCamada(edicion, contexto)).toHaveProperty('errores.loteDeOrigenId');
    expect(resumenDelDestete(edicion)).toBe('');
  });

  it('si no lo puede ver, no dice que está cerrado ni propone otro', () => {
    const edicion = alTraer(['b'], 'sin_acceso');
    expect(edicion).toMatchObject({ origenFalta: 'sin_acceso', loteDeOrigenId: null });
    const { errores } = datosDeDesteteDeCamada(edicion, contexto) as { errores: Record<string, string> };
    expect(errores.loteDeOrigenId).toContain('No tiene acceso');
    expect(errores.loteDeOrigenId).not.toContain('cerrado');
  });

  it('con el lote abierto en otra finca que la cerda, no dice que está cerrado ni propone otro', () => {
    const inicial = destete({ cabezas: '10' });
    const traido = {
      lotes: [lote('a'), lote('b', { localidadId: 'finca-b' })],
      cerda: { ...CERDA_DEL_LOTE, localidadId: 'finca-b' },
      falta: null,
    };
    const edicion = { ...inicial, ...alTraerLosLotes(inicial, traido) };
    expect(edicion).toMatchObject({ origenFalta: 'otra_finca', loteDeOrigenId: null });
    expect(origenesDelDestete(edicion).map((l) => l.id)).toEqual(['b']);
    const { errores } = datosDeDesteteDeCamada(edicion, contexto) as { errores: Record<string, string> };
    expect(errores.loteDeOrigenId).toContain('en otra finca');
    expect(errores.loteDeOrigenId).not.toContain('cerrado');
    expect(resumenDelDestete(edicion)).toBe('');
  });

  it('con el lote de la camada abierto no cambia nada', () => {
    expect(alTraer(['a', 'b'])).toMatchObject({ origenFalta: null, loteDeOrigenId: 'a', loteDeDestinoId: 'a' });
  });
});

describe('de qué lotes pueden salir', () => {
  const lotes = [
    lote('a'),
    lote('b'),
    lote('x', { localidadId: 'otra' }),
    lote('t', { propiedad: 'de_tercero', propietario: 'Don Juan' }),
  ];
  const ids = (cerda: typeof CERDA_DEL_LOTE | null) =>
    origenesDelDestete({ lotes, cerda, camada: CAMADA }).map((l) => l.id);

  it('solo los de la finca y el dueño de la cerda; sin conocerla, el de la camada', () => {
    expect(ids(CERDA_DEL_LOTE)).toEqual(['a', 'b']);
    expect(ids(null)).toEqual(['a']);
  });

  it('avisa de los lechones que quedan en el libro al cerrar con «Murieron todos»', () => {
    const cierre = destete({ cabezas: '0', sinDestetados: 'murieron', enElLote: 3 });
    expect(avisoDeLechonesSinMuerte(cierre)).toContain('El lote «Lote a» aún tiene 3 lechones: anote las muertes');
    expect(avisoDeLechonesSinMuerte({ ...cierre, enElLote: 0 })).toBe('');
    expect(avisoDeLechonesSinMuerte({ ...cierre, sinDestetados: 'vendidos_o_pasados' })).toBe('');
  });
});

describe('las cifras de la cerda en su ficha', () => {
  const cifras = {
    nacidosVivos: 23,
    destetados: 10,
    nacidosVivosDeLasDestetadas: 12,
    diasDeDesteteAServicio: null,
    camadas: [{} as never],
  };

  it('pone los destetados contra los nacidos de sus camadas', () => {
    expect(cifrasParaMostrar(cifras)).toEqual([
      { texto: 'Nacidos vivos', valor: '23' },
      { texto: 'Destetados', valor: '10 de 12', nota: 'Solo camadas con destete anotado.' },
    ]);
  });

  it('a una cerda no se le ofrece transferencia de embrión', () => {
    expect(opcionesDeTipoDeServicio('porcino').map((o) => o.valor)).toEqual(['monta_natural', 'inseminacion']);
    expect(opcionesDeTipoDeServicio('bovino')).toHaveLength(3);
  });
});

describe('la historia de la cerda', () => {
  beforeEach(() => setActivePinia(createPinia()));

  const vigente = {
    id: 'p',
    fecha: '2026-05-01',
    tipo: 'normal',
    estado: 'vigente',
    criasVivas: 12,
    criasMuertas: 1,
    criasMomificadas: 1,
    loteDeCriasId: 'a',
    motivoDeAnulacion: null,
  };
  const historia = (destetes: unknown[]) =>
    ({ partos: [vigente], destetesDeCamada: destetes }) as unknown as ReproduccionDeLaHembra;

  it('falta destetar la última camada mientras no tenga un destete vigente', () => {
    expect(camadaPorDestetar(historia([]), cerda)).toMatchObject({ partoId: 'p', loteId: 'a', nacidosVivos: 12 });
    expect(camadaPorDestetar(historia([{ partoId: 'p', estado: 'vigente' }]), cerda)).toBeNull();
  });

  it('cuenta vivos, muertos y momias, y nunca dice 0 destetados si ya se habían vendido', () => {
    expect(detalleDeCamada(historia([]).partos[0]!)).toBe('Normal · 12 vivos · 1 muerto · 1 momia');
    const texto = textoDelDestete(
      { fecha: '2026-05-22', cabezas: 0, sinDestetados: 'vendidos_o_pasados' } as never,
      12,
    );
    expect(texto).toContain('sin dato de destetados');
    expect(textoDelDestete(null, 12)).toBe('Sin destete anotado');
  });
});
