import { describe, expect, it } from 'vitest';
import { operadorDePrueba, UnidadDeTrabajoEnMemoria } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { ReporteInvalido } from '../../../dominio/errores-de-reportes.js';
import { BajasConSoporteReporte } from './bajas-con-soporte.js';
import { ComprasYVentasReporte } from './compras-y-ventas.js';
import type { DependenciasDeReportes } from './dependencias-de-reportes.js';
import { GananciaDePesoReporte } from './ganancia-de-peso.js';
import { GuiasDeMovilizacionReporte } from './guias-de-movilizacion.js';

/** Una consulta que devuelve tantas filas como se le pidan (hasta `existentes`) y recuerda con qué filtro la llamaron. */
class ListaLarga {
  filtros: Record<string, unknown>[] = [];
  constructor(private readonly existentes: number) {}

  async listar(filtro: { limite?: number } & Record<string, unknown>) {
    this.filtros.push(filtro);
    return Array.from({ length: Math.min(this.existentes, filtro.limite ?? 500) }, (_, i) => ({
      id: String(i),
      lineasDelLibro: 0,
      documentoDeVentaId: null,
      documentoAnulado: false,
    }));
  }

  async alcanceLimitado() {
    return false;
  }

  async pesajesDelPeriodo(filtro: { limite: number }) {
    return Array.from({ length: Math.min(this.existentes, filtro.limite) }, () => ({}));
  }
}

const dependencias = (parcial: Record<string, unknown>) =>
  ({
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    permisos: { tiene: async () => true },
    consultas: new ListaLarga(0),
    ...parcial,
  }) as unknown as DependenciasDeReportes;

const periodo = { desde: '2026-01-01', hasta: '2026-12-31' };

describe('los reportes no entregan listas cortadas', () => {
  it('compras y ventas rechaza el período que pasa de 2,000 compras en vez de cortarlo', async () => {
    const compras = new ListaLarga(2001);
    const reporte = new ComprasYVentasReporte(dependencias({ compras, ventas: new ListaLarga(0) }));

    await expect(reporte.ejecutar(operadorDePrueba(), periodo)).rejects.toThrow(ReporteInvalido);
    expect(compras.filtros[0]).toMatchObject({ limite: 2001 });
  });

  it('compras y ventas pide al filtrar por tercero que la base lo filtre, no la lista ya cortada', async () => {
    const compras = new ListaLarga(1);
    const ventas = new ListaLarga(1);
    const reporte = new ComprasYVentasReporte(dependencias({ compras, ventas }));

    await reporte.ejecutar(operadorDePrueba(), { ...periodo, terceroId: 't1' });

    expect(compras.filtros[0]).toMatchObject({ proveedorId: 't1' });
    expect(ventas.filtros[0]).toMatchObject({ clienteId: 't1' });
  });

  it('las bajas con soporte rechazan el período que pasa de 5,000', async () => {
    const reporte = new BajasConSoporteReporte(dependencias({ bajas: new ListaLarga(5001) }));

    await expect(reporte.ejecutar(operadorDePrueba(), periodo)).rejects.toThrow(ReporteInvalido);
  });

  it('la ganancia de peso rechaza el período que pasa de 20,000 pesajes en vez de usar los más antiguos', async () => {
    const reporte = new GananciaDePesoReporte(dependencias({ consultas: new ListaLarga(20001) }));

    await expect(reporte.ejecutar(operadorDePrueba(), periodo)).rejects.toThrow(/más de 20000 pesajes/);
  });

  it('las guías de movilización rechazan el período que pasa de 2,000 traslados y los piden con una fila de más', async () => {
    const traslados = new ListaLarga(2001);
    const reporte = new GuiasDeMovilizacionReporte(
      dependencias({ compras: new ListaLarga(0), ventas: new ListaLarga(0), traslados }),
    );

    await expect(reporte.ejecutar(operadorDePrueba(), periodo)).rejects.toThrow(/más de 2000 traslados/);
    expect(traslados.filtros[0]).toMatchObject({ limite: 2001, estado: 'vigente' });
  });
});
