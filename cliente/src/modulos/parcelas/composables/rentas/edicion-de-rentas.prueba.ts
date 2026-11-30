import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { CuotaDeLaLista } from '../../servicios/rentas.api';
import {
  accionesDeCuota,
  agruparPorMes,
  consultaDeRentas,
  descripcionDeLaRenta,
  diasParaVencer,
  FILTROS_DE_RENTAS_INICIALES,
  hayFiltrosDeRentas,
  localidadesDeLasCuotas,
  mensajeDeDesmarcar,
  mensajeDeMarca,
  situacionDeCuota,
  sumarDiasAFecha,
  textoDeVencimiento,
} from './edicion-de-rentas';

// Los formatos de cantidades y fechas leen la sesión (Pinia).
beforeEach(() => setActivePinia(createPinia()));

const cuota = (cambios: Partial<CuotaDeLaLista> = {}): CuotaDeLaLista => ({
  id: 'c-1',
  contratoId: 'k-1',
  numero: 3,
  vencimiento: '2026-12-01',
  periodoDesde: '2026-12-01',
  periodoHasta: '2026-12-31',
  monto: '1500.00',
  cantidad: null,
  estado: 'pendiente',
  referencia: null,
  marcadaEn: null,
  motivoDeOmision: null,
  contratoNumero: 7,
  contratoAnio: 2026,
  contraparte: 'Finca La Esperanza',
  lado: 'recibido',
  clase: 'arrendamiento',
  localidadId: 'l-1',
  localidadNombre: 'Finca Norte',
  formaDeRenta: 'dinero',
  moneda: 'GTQ',
  unidadDeEspecie: null,
  porcentajeDeCosecha: null,
  producto: null,
  ...cambios,
});

describe('fechas de las cuotas', () => {
  it('suma y resta días cruzando meses y años', () => {
    expect(sumarDiasAFecha('2026-12-30', 3)).toBe('2027-01-02');
    expect(sumarDiasAFecha('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('cuenta los días hasta el vencimiento', () => {
    expect(diasParaVencer('2026-12-01', '2026-11-26')).toBe(5);
    expect(diasParaVencer('2026-11-20', '2026-11-26')).toBe(-6);
  });

  it('distingue vencida, por vencer, al día y cerrada', () => {
    const hoy = '2026-11-26';
    expect(situacionDeCuota(cuota({ vencimiento: '2026-11-25' }), hoy)).toBe('vencida');
    expect(situacionDeCuota(cuota({ vencimiento: '2026-11-26' }), hoy)).toBe('por-vencer');
    expect(situacionDeCuota(cuota({ vencimiento: '2026-12-11' }), hoy)).toBe('por-vencer');
    expect(situacionDeCuota(cuota({ vencimiento: '2026-12-12' }), hoy)).toBe('al-dia');
    expect(situacionDeCuota(cuota({ estado: 'documentada', vencimiento: '2026-01-01' }), hoy)).toBe('cerrada');
  });

  it('dice cuánto falta o cuánto pasó, solo de las pendientes', () => {
    const hoy = '2026-11-26';
    expect(textoDeVencimiento(cuota({ vencimiento: '2026-11-23' }), hoy)).toBe('Venció hace 3 días');
    expect(textoDeVencimiento(cuota({ vencimiento: '2026-11-25' }), hoy)).toBe('Venció hace 1 día');
    expect(textoDeVencimiento(cuota({ vencimiento: '2026-11-26' }), hoy)).toBe('Vence hoy');
    expect(textoDeVencimiento(cuota({ vencimiento: '2026-11-28' }), hoy)).toBe('Vence en 2 días');
    expect(textoDeVencimiento(cuota({ estado: 'omitida' }), hoy)).toBe('');
  });
});

describe('filtros de la lista', () => {
  it('por omisión pide las pendientes sin más', () => {
    expect(consultaDeRentas(FILTROS_DE_RENTAS_INICIALES, '2026-11-26')).toEqual({
      estado: 'pendiente',
      lado: undefined,
      localidadId: undefined,
      venceAntesDe: undefined,
    });
    expect(hayFiltrosDeRentas(FILTROS_DE_RENTAS_INICIALES)).toBe(false);
  });

  it('«solo vencidas» pide las pendientes anteriores a hoy', () => {
    const consulta = consultaDeRentas(
      { ...FILTROS_DE_RENTAS_INICIALES, estado: null, soloVencidas: true },
      '2026-11-26',
    );

    expect(consulta).toMatchObject({ estado: 'pendiente', venceAntesDe: '2026-11-25' });
    expect(hayFiltrosDeRentas({ ...FILTROS_DE_RENTAS_INICIALES, soloVencidas: true })).toBe(true);
  });

  it('cualquier cambio de estado, lado o localidad cuenta como filtro', () => {
    expect(hayFiltrosDeRentas({ ...FILTROS_DE_RENTAS_INICIALES, estado: null })).toBe(true);
    expect(hayFiltrosDeRentas({ ...FILTROS_DE_RENTAS_INICIALES, lado: 'otorgado' })).toBe(true);
    expect(hayFiltrosDeRentas({ ...FILTROS_DE_RENTAS_INICIALES, localidadId: 'l-1' })).toBe(true);
  });
});

describe('qué se espera en la cuota', () => {
  it('especie por cantidad con unidad y producto', () => {
    const texto = descripcionDeLaRenta(
      cuota({
        formaDeRenta: 'especie_cantidad',
        monto: null,
        cantidad: '20',
        unidadDeEspecie: 'quintales',
        producto: 'maíz',
      }),
    );
    expect(texto).toContain('quintales de maíz');
  });

  it('porcentaje de la cosecha sin montos', () => {
    const texto = descripcionDeLaRenta(
      cuota({ formaDeRenta: 'especie_porcentaje', monto: null, porcentajeDeCosecha: '50', producto: 'café' }),
    );
    expect(texto).toContain('% de la cosecha de café');
  });
});

describe('mensajes', () => {
  it('marcar aclara que es solo un recordatorio y según el lado habla de factura o de cobro', () => {
    expect(mensajeDeMarca(cuota())).toContain('ya llegó la factura');
    expect(mensajeDeMarca(cuota())).toContain('no crea documentos, deudas ni pagos');
    expect(mensajeDeMarca(cuota({ lado: 'otorgado' }))).toContain('ya se cobró');
  });

  it('devolver a pendiente avisa que se pierde la referencia', () => {
    expect(mensajeDeDesmarcar(cuota({ estado: 'documentada', referencia: 'FEL A-123' }))).toContain('«FEL A-123»');
    expect(mensajeDeDesmarcar(cuota({ estado: 'documentada' }))).not.toContain('referencia');
  });
});

describe('acciones por estado', () => {
  it('la pendiente se marca u omite; la documentada se devuelve; la omitida no tiene acciones', () => {
    expect(accionesDeCuota('pendiente')).toEqual({ marcar: true, omitir: true, desmarcar: false });
    expect(accionesDeCuota('documentada')).toEqual({ marcar: false, omitir: false, desmarcar: true });
    expect(accionesDeCuota('omitida')).toEqual({ marcar: false, omitir: false, desmarcar: false });
  });
});

describe('agrupación', () => {
  it('agrupa por mes de vencimiento en orden y con título en español', () => {
    const grupos = agruparPorMes([
      cuota({ id: 'a', vencimiento: '2027-01-01' }),
      cuota({ id: 'b', vencimiento: '2026-12-15' }),
      cuota({ id: 'c', vencimiento: '2026-12-01' }),
    ]);

    expect(grupos.map((grupo) => grupo.titulo)).toEqual(['diciembre de 2026', 'enero de 2027']);
    expect(grupos[0]?.cuotas.map((c) => c.id)).toEqual(['c', 'b']);
  });

  it('las localidades salen sin repetir y por nombre', () => {
    const localidades = localidadesDeLasCuotas([
      cuota({ localidadId: 'l-2', localidadNombre: 'Zacapa' }),
      cuota({ localidadId: 'l-1', localidadNombre: 'Álamo' }),
      cuota({ localidadId: 'l-2', localidadNombre: 'Zacapa' }),
    ]);

    expect(localidades).toEqual([
      { id: 'l-1', nombre: 'Álamo' },
      { id: 'l-2', nombre: 'Zacapa' },
    ]);
  });
});
