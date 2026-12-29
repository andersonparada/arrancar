import { describe, expect, it } from 'vitest';
import type { EntradaPorFacturarAlCorte, LecturasParaContabilidad } from '../../puertos/lecturas-para-contabilidad.js';
import { ResponderRevisionDeLoPorFacturar } from './responder-revision-de-lo-por-facturar.js';
import { ResponderSaldosDeAuxiliaresDeInventarios } from './responder-saldos-de-auxiliares.js';

const operador = { usuarioId: 'u', empresaId: 'e', cuentaId: 'c', esSuperacceso: false };

const entrada = (datos: Partial<EntradaPorFacturarAlCorte>): EntradaPorFacturarAlCorte => ({
  numero: 1,
  proveedorId: 'p1',
  terceroId: 't1',
  fecha: '2026-03-01',
  centavos: 1_000n,
  pendiente: true,
  sinPrecio: false,
  ...datos,
});

interface Caso {
  entradas: EntradaPorFacturarAlCorte[];
  conPuente?: string[];
  verCostos?: boolean;
}

const dependenciasDe = ({ entradas, conPuente = [], verCostos = true }: Caso) => ({
  lecturas: {
    valorPorTipo: async () => [],
    pendienteEnElPuente: async () => 0n,
    estimacionDeDeterioro: async () => 0n,
    comprasSinRecibir: async () => null,
    porFacturarAl: async () => entradas,
    proveedoresConPuentePendiente: async () => conPuente,
  } satisfies LecturasParaContabilidad,
  carga: { obtener: async () => ({ fechaDeInicio: '2026-01-01', cerrada: true }) },
  inicioContable: { obtener: async () => null },
  permisos: { tiene: async () => verCostos },
});

const porFacturarEnLosSaldos = async (caso: Caso, proposito: 'apertura' | 'cuadratura') => {
  const responder = new ResponderSaldosDeAuxiliaresDeInventarios(dependenciasDe(caso));
  const { lineas } = await responder.ejecutar(operador, { fecha: '2026-03-31', proposito });
  return lineas.filter(({ rol }) => rol === 'mercaderia_recibida_por_facturar');
};

const revision = (caso: Caso) =>
  new ResponderRevisionDeLoPorFacturar(dependenciasDe(caso)).ejecutar(operador, '2026-03-31');

describe('«Me llegó» en los saldos para Contabilidad', () => {
  const entradas = [
    entrada({}),
    entrada({ numero: 2, centavos: 500n }),
    entrada({ numero: 3, proveedorId: 'p2', terceroId: 't2', centavos: 0n, pendiente: false }),
  ];

  it('informa lo que se debe a cada proveedor, acreedor; en la cuadratura aun en cero', async () => {
    const lineas = await porFacturarEnLosSaldos({ entradas }, 'cuadratura');

    expect(lineas.map((l) => [l.terceroId, l.montoCentavos])).toEqual([
      ['t1', -1_500],
      ['t2', 0],
    ]);
    expect(await porFacturarEnLosSaldos({ entradas }, 'apertura')).toHaveLength(1);
  });

  it('quien no lo usa no recibe líneas ni avisos', async () => {
    expect(await porFacturarEnLosSaldos({ entradas: [] }, 'cuadratura')).toEqual([]);
    expect(await revision({ entradas: [] })).toEqual([]);
  });
});

describe('«Me llegó» en la revisión del cierre', () => {
  const entradas = [
    entrada({}),
    entrada({ numero: 2, proveedorId: 'p2', fecha: '2026-03-20', centavos: 0n, pendiente: false, sinPrecio: true }),
  ];

  it('cuenta lo que sigue sin factura con su antigüedad y lo anotado sin precio', async () => {
    const [sinFactura, sinPrecio, puente] = await revision({ entradas });

    expect(sinFactura).toMatchObject({ cantidad: 1, montoCentavos: 1_000 });
    expect(sinFactura!.etiqueta).toContain('hace 30 días');
    expect(sinPrecio).toMatchObject({ cantidad: 1 });
    expect(puente).toMatchObject({ cantidad: 0, nivel: 'pide_motivo' });
  });

  it('pide motivo por el proveedor que tiene compras sin recibir y mercadería sin ligar', async () => {
    const [, , puente] = await revision({ entradas, conPuente: ['p1', 'p2'] });

    expect(puente).toMatchObject({ cantidad: 1, nivel: 'pide_motivo' });
  });

  it('sin ver costos no dice montos', async () => {
    const [sinFactura] = await revision({ entradas, verCostos: false });

    expect(sinFactura!.montoCentavos).toBeNull();
  });
});
