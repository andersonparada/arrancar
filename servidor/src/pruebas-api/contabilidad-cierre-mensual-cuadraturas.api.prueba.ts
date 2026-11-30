import { beforeAll, describe, expect, it } from 'vitest';
import { DocumentosPorPagarDePrueba } from './soporte/cuentas-por-pagar.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { consultar } from './soporte/escenario-de-documentos.js';
import {
  RUTA_DE_PARTIDAS,
  prepararEscenarioDeHechos,
  type EscenarioDeHechos,
} from './soporte/escenario-de-hechos-api.js';
import { cerrarMes, revisar } from './soporte/escenario-de-cierre-mensual.js';

const entorno = usarEntornoApi();
const ENERO = '2026-01-15';
let escenario: EscenarioDeHechos;
let documentos: DocumentosPorPagarDePrueba;

const propietario = () => escenario.cuenta.propietario;
interface Hallazgo {
  codigo: string;
  nivel: string;
  mensaje: string;
}
const hallazgo = (revision: { hallazgos: Hallazgo[] }, codigo: string) =>
  revision.hallazgos.find((h) => h.codigo === codigo);

beforeAll(async () => {
  escenario = await prepararEscenarioDeHechos(entorno, 'cierrecuadratura');
  documentos = new DocumentosPorPagarDePrueba(escenario, ENERO);
});

describe('cuadraturas contra lo que informan los módulos', () => {
  it('con el mayor igual a lo que debe Cuentas por pagar, no hay diferencias', async () => {
    await documentos.registrar({ fechaRecepcion: ENERO });

    const revision = await revisar(propietario(), 1);

    expect(revision.cifras).toContainEqual(expect.objectContaining({ clave: 'partidas_contabilizadas', valor: '1' }));
    expect(hallazgo(revision, 'cuadratura_con_diferencia')).toBeUndefined();
    expect(revision.exigeMotivo).toBe(false);
  });

  it('una partida manual en la cuenta de proveedores la descuadra: pide motivo y lo explica', async () => {
    const manual = await propietario().post(RUTA_DE_PARTIDAS, {
      tipo: 'diario',
      fecha: '2026-01-20',
      glosa: 'Ajuste a mano en proveedores',
      referenciaDeRespaldo: 'Hoja de trabajo del contador',
      lineas: [
        { cuentaId: escenario.cuentas.proveedores, debe: '100.00', haber: '0' },
        { cuentaId: escenario.cuentas.gasto, debe: '0', haber: '100.00' },
      ],
    });
    expect(manual.estado, JSON.stringify(manual.cuerpo)).toBe(201);
    expect((await propietario().post(`${RUTA_DE_PARTIDAS}/${manual.cuerpo.id}/contabilizar`, {})).estado).toBe(200);

    const revision = await revisar(propietario(), 1);

    const diferencia = hallazgo(revision, 'cuadratura_con_diferencia')!;
    expect(diferencia.nivel).toBe('pide_motivo');
    expect(diferencia.mensaje).toContain('1.1 Proveedores');
    expect(diferencia.mensaje).toContain('Q 100.00');
    expect(diferencia.mensaje).toContain('1 partida(s) manual(es) en cuentas de control');
    expect(revision.exigeMotivo).toBe(true);
  });

  it('cerrar con diferencias exige el motivo y lo deja en el período y en la auditoría', async () => {
    const sinMotivo = await cerrarMes(propietario(), 1);
    expect(sinMotivo.cuerpo.error.codigo).toBe('motivo_de_cierre_requerido');

    const cerrado = await cerrarMes(propietario(), 1, { motivo: 'Lo regulariza el contador en febrero' });

    expect(cerrado.estado, JSON.stringify(cerrado.cuerpo)).toBe(200);
    expect(cerrado.cuerpo.periodo.motivoDeCierre).toBe('Lo regulariza el contador en febrero');
    const [fila] = await consultar<{
      motivo: string;
      anterior: { revision: { hallazgos: Array<{ codigo: string }> } };
    }>(
      `select motivo, anterior from core.auditoria where recurso = 'contabilidad.periodos' and registro_id like '%:2026-01'`,
    );
    expect(fila!.motivo).toBe('Lo regulariza el contador en febrero');
    expect(fila!.anterior.revision.hallazgos.map((h) => h.codigo)).toContain('cuadratura_con_diferencia');
  });

  it('la diferencia sigue en el mes siguiente mientras nadie la regularice (el mayor es acumulado)', async () => {
    const revision = await revisar(propietario(), 2);

    expect(revision.cifras).toContainEqual(expect.objectContaining({ clave: 'partidas_contabilizadas', valor: '0' }));
    expect(hallazgo(revision, 'cuadratura_con_diferencia')).toBeDefined();
  });
});
