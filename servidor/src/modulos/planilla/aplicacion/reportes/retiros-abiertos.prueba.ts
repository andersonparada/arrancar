import { describe, expect, it } from 'vitest';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import type { FilaDeReporte } from '../dto/reporte.dto.js';
import { hojasDeReporte } from './hojas-de-reporte.js';
import { armarReporte } from './armar-reporte.js';
import { sueldosPagadosYPorPagar } from './reportes-de-dinero.js';
import { hallazgosDeRetiros, seccionDeRetirosAbiertos } from './retiros-abiertos.js';

const retiro = (cambios: FilaDeReporte = {}): FilaDeReporte => ({
  retiro: '3-2026',
  fecha: '2026-12-10',
  custodio: 'Don Pedro',
  monto: '1000.00',
  repartido: '450.00',
  anticipos: '150.00',
  entregado: '250.00',
  dias: 5,
  ...cambios,
});

const centavos = (fila: FilaDeReporte, clave: string) => aCentavos(String(fila[clave]));

describe('retiros de efectivo abiertos', () => {
  it('quien ve la empresa entera ve el cuadre completo: monto = entregado + sin entregar + sin repartir', () => {
    const [fila] = seccionDeRetirosAbiertos([retiro()], { entera: true, diasParaAviso: 3 }).filas;

    expect(fila).toMatchObject({ monto: '1000.00', entregado: '250.00', sinEntregar: '350.00', sinRepartir: '400.00' });
    expect(centavos(fila!, 'entregado') + centavos(fila!, 'sinEntregar') + centavos(fila!, 'sinRepartir')).toBe(
      centavos(fila!, 'monto'),
    );
  });

  it('con alcance parcial solo muestra lo repartido a lo que ve, sin el monto ni lo que falta repartir, y lo dice', () => {
    const seccion = seccionDeRetirosAbiertos([retiro()], { entera: false, diasParaAviso: 3 });

    expect(seccion.filas[0]).toMatchObject({
      monto: null,
      sinRepartir: null,
      repartido: '450.00',
      anticipos: '150.00',
    });
    expect(seccion.notas.join(' ')).toContain('Parcial');
    expect(seccion.notas.join(' ')).toContain('no es salario pagado');
  });

  it('resalta el retiro que pasó el plazo configurado y no el que está dentro', () => {
    const { filas } = seccionDeRetirosAbiertos([retiro({ dias: 2 }), retiro({ dias: 3 })], {
      entera: true,
      diasParaAviso: 3,
    });

    expect(filas.map((fila) => fila['estado'])).toEqual(['', 'Pasó el plazo: entregue o liquide']);
  });

  it('el aviso de la contingencia sale solo de los retiros que pasaron el plazo y no lleva cifras', () => {
    const avisos = hallazgosDeRetiros([retiro({ dias: 2 }), retiro({ dias: 7 })], 3);

    expect(avisos).toHaveLength(1);
    expect(avisos[0]).toMatchObject({ avisos: ['salario_retirado_sin_entregar'], desde: '2026-12-10' });
    expect(avisos[0]!.detalle).toContain('Retiro 3-2026');
    expect(avisos[0]!.detalle).not.toContain('1000');
  });

  it('la sección no se suma a los totales del reporte y sale en su propia hoja del Excel', () => {
    const reporte = armarReporte({
      definicion: sueldosPagadosYPorPagar,
      lectura: {
        filas: [{ planilla: '1-2026', monto: '100.00' }],
        secciones: [seccionDeRetirosAbiertos([retiro()], { entera: true, diasParaAviso: 3 })],
      },
      empresa: { nombre: 'Finca', nit: null },
      filtro: { desde: '2026-12-01', hasta: '2026-12-15' },
      verMontos: true,
    });

    expect(reporte.totales).toMatchObject({ monto: '100.00' });
    expect(hojasDeReporte(reporte).map((hoja) => hoja.nombre)).toEqual(['Reporte', 'Retiros abiertos', 'Datos']);
  });
});
