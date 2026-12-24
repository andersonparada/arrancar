/** SOP-1: lo que soporte sigue haciendo (configurar, corregir el NIT, reprocesar) y lo que ya no (regenerar). */
import { describe, expect, it } from 'vitest';
import { DocumentosPorPagarDePrueba } from './soporte/cuentas-por-pagar.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { consultar, nitValido } from './soporte/escenario-de-documentos.js';
import { enlazarRol, prepararEscenarioDeHechos, RUTA_DE_HECHOS } from './soporte/escenario-de-hechos-api.js';
import { deMes } from './soporte/escenario-de-cierre-mensual.js';
import { darDeAltaCuenta } from './soporte/escenarios.js';
import { esperarNoOpera, soporteEn } from './soporte/soporte-no-opera.js';

const entorno = usarEntornoApi();

describe('soporte configura', () => {
  it('cambia variables, crea conceptos y corrige el NIT con motivo', async () => {
    const cuenta = await darDeAltaCuenta(entorno, {
      nombre: 'Sop configura',
      usuario: 'propietariosopconfigura',
      modulos: ['bancos'],
    });
    const empresa = `/api/empresas/${cuenta.empresaId}`;
    const datos = (nit: string, extra = {}) => ({ nombre: 'Rancho de soporte', nit, ...extra });
    await cuenta.propietario.put(empresa, datos(nitValido('4100001')));
    const soporte = await soporteEn(entorno, cuenta.empresaId);

    const variable = await soporte.put('/api/configuracion/bancos.chequeras.maximo_cheques', {
      nivel: 'empresa',
      valor: 100,
    });
    const nuevo = (nombre: string, pideAprobacion: boolean) => ({
      nombre,
      aplicaA: 'ambos',
      actividadDeFlujo: 'operacion',
      grupoDeFlujo: null,
      esCargoBancario: false,
      pideDatosDeIntereses: false,
      admiteFactura: false,
      activo: true,
      pideAprobacion,
    });
    const concepto = await soporte.post('/api/bancos/conceptos', nuevo('Concepto de soporte', true));
    const sinPedirla = await soporte.post('/api/bancos/conceptos', nuevo('Sin aprobación', false));
    const cambiado = await soporte.put(
      `/api/bancos/conceptos/${concepto.cuerpo.id}`,
      nuevo('Concepto de soporte', false),
    );
    const sinMotivo = await soporte.put(empresa, datos(nitValido('4100002')));
    const corregido = await soporte.put(empresa, datos(nitValido('4100002'), { motivoDelNit: 'Mal escrito' }));

    expect(variable.estado, JSON.stringify(variable.cuerpo)).toBe(204);
    expect(concepto.estado, JSON.stringify(concepto.cuerpo)).toBe(201);
    esperarNoOpera(sinPedirla);
    esperarNoOpera(cambiado);
    const conceptos = await consultar<{ nombre: string; pide_aprobacion: boolean }>(
      `select nombre, pide_aprobacion from bancos.conceptos
        where empresa_id = $1 and nombre in ('Concepto de soporte', 'Sin aprobación')`,
      [cuenta.empresaId],
    );
    expect(conceptos).toEqual([{ nombre: 'Concepto de soporte', pide_aprobacion: true }]);
    expect(sinMotivo.estado, JSON.stringify(sinMotivo.cuerpo)).toBe(400);
    expect(corregido.estado, JSON.stringify(corregido.cuerpo)).toBe(200);
    const [rastro] = await consultar<{ n: number }>(
      `select count(*)::int as n from core.auditoria where empresa_id = $1 and accion = 'corregir' and motivo = 'Mal escrito'`,
      [cuenta.empresaId],
    );
    expect(rastro!.n).toBe(1);
  });
});

describe('soporte y la contabilidad', () => {
  it('reprocesa lo pendiente sin tocar lo demás, pero no regenera el mes', async () => {
    const e = await prepararEscenarioDeHechos(entorno, 'sophechos');
    const { empresaId, propietario } = e.cuenta;
    const documentos = new DocumentosPorPagarDePrueba(e, '2026-01-15');
    const partidas = () =>
      consultar<{ id: string; estado: string; total: string }>(
        `select p.id, p.estado, sum(l.debe)::text as total from contabilidad.partidas p
           join contabilidad.lineas_de_partida l on l.partida_id = p.id
          where p.empresa_id = $1 group by p.id order by p.creado_en`,
        [empresaId],
      );
    const registrar = (total: string) =>
      documentos.registrar({ fechaRecepcion: '2026-01-15', lineas: [{ conceptoId: e.conceptoId, total }] });
    await registrar('300.00');
    const [enlace] = await consultar<{ id: string; cuenta_id: string }>(
      `select id, cuenta_id from contabilidad.enlaces where empresa_id = $1 and rol = 'iva_credito_fiscal'`,
      [empresaId],
    );
    await propietario.delete(`/api/contabilidad/enlaces/${enlace!.id}`);
    await registrar('500.00');
    const antes = await partidas();
    expect(antes.map((p) => p.total)).toEqual(['300.00']);
    const soporte = await soporteEn(entorno, empresaId);

    await enlazarRol(
      { ...e, cuenta: { ...e.cuenta, propietario: soporte } },
      { rol: 'iva_credito_fiscal', llave: null, cuentaId: enlace!.cuenta_id },
    );
    const reproceso = await soporte.post(`${RUTA_DE_HECHOS}/reprocesar`, {});
    const reprocesadas = await partidas();

    expect(reproceso.estado, JSON.stringify(reproceso.cuerpo)).toBe(200);
    expect(reprocesadas.map((p) => p.total)).toEqual(['300.00', '500.00']);
    expect(reprocesadas[0]).toEqual(antes[0]);
    esperarNoOpera(await soporte.post(`${deMes(1)}/regenerar`, {}));
    expect(await partidas()).toEqual(reprocesadas);
    const regenerada = await propietario.post(`${deMes(1)}/regenerar`, {});
    expect(regenerada.estado, JSON.stringify(regenerada.cuerpo)).toBe(200);
    expect(regenerada.cuerpo.anuladas).toBe(2);
  });
});
