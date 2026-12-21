import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import {
  RUTA_DE_PLANILLAS,
  crearPlanillaDeLaSemana,
  novedadDeDias,
  prepararPlanilla,
  type EscenarioDePlanilla,
} from './planilla-planillas.soporte.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let aprobador: ClienteApi;
let sinMontos: ClienteApi;
let sinVer: ClienteApi;
let finiquitoId: string;

const RUTA_DE_TRABAJADORES = '/api/planilla/trabajadores';
const FIN = '2026-03-06';
const MOTIVO = { motivoBajoMinimo: 'Acuerdo de la finca por temporada baja' };
const FUENTE = 'Acuerdo de prueba finiquito certificado';
const BORRAR_CIFRA = `delete from planilla.parametros_legales where fuente = '${FUENTE}'`;

beforeAll(async () => {
  await comoPropietario(BORRAR_CIFRA, []);
  const cifra = await entorno.soporte.post('/api/planilla/parametros', {
    clave: 'provision_indemnizacion_fiscal_pct',
    vigenteDesde: '2026-01-01',
    valor: '8.3300',
    fuente: FUENTE,
  });
  if (cifra.estado !== 201) throw new Error(`Cifra: ${cifra.estado} ${JSON.stringify(cifra.cuerpo)}`);
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Finiquito certificado',
    usuario: 'propietariocertificado',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararPlanilla(cuenta);
  const base = ['planilla.grupos-de-pago.ver-todos', 'empresas.localidades.ver-todas'];
  aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobador',
    apellidos: 'De certificado',
    permisos: [...base, 'planilla.planillas.ver', 'planilla.planillas.aprobar', 'planilla.montos.ver'],
  });
  sinMontos = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Sinmontos',
    apellidos: 'Certificado',
    permisos: [...base, 'planilla.trabajadores.ver'],
  });
  sinVer = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Sinver',
    apellidos: 'Certificado',
    permisos: [...base, 'planilla.montos.ver'],
  });
});

afterAll(async () => {
  await comoPropietario(BORRAR_CIFRA, []);
});

const certificado = (cliente: ClienteApi, relacionId: string, consulta = '') =>
  cliente.get(`/api/planilla/relaciones/${relacionId}/certificado-de-trabajo.pdf${consulta}`);

async function aprobarLaOrdinaria(): Promise<void> {
  const planilla = await crearPlanillaDeLaSemana(cuenta, escenario, 0);
  const fechas = ['2026-03-02', '2026-03-03', '2026-03-04', '2026-03-05', '2026-03-06'];
  await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/novedades`, {
    novedades: fechas.map((fecha) => novedadDeDias(escenario, fecha)),
  });
  expect((await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/calcular`, {})).estado).toBe(200);
  expect((await aprobador.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/aprobar`, MOTIVO)).estado).toBe(200);
}

describe('PL-FT: el certificado de trabajo (CT art. 87) y la línea del embargo', () => {
  it('una relación vigente todavía no tiene certificado', async () => {
    const respuesta = await certificado(cuenta.propietario, escenario.relacionId);

    expect(respuesta.estado).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('certificado_de_relacion_vigente');
  });

  it('al terminar la relación se entrega un PDF que no se guarda en caché, con lo que el trabajador pide', async () => {
    await cuenta.propietario.post(`${RUTA_DE_TRABAJADORES}/${escenario.trabajadorId}/terminar`, {
      confirmoSinInamovilidad: true,
      confirmoRenunciaEscritaYVoluntaria: true,
      fechaDeFin: FIN,
      causaDeFin: 'fin_de_plazo_u_obra',
    });
    await aprobarLaOrdinaria();

    const simple = await certificado(cuenta.propietario, escenario.relacionId);
    const pedido = await certificado(
      cuenta.propietario,
      escenario.relacionId,
      '?eficiencia=Muy%20buena&conducta=Excelente&causa=true',
    );

    expect(simple.estado).toBe(200);
    expect(simple.cabeceras['content-type']).toBe('application/pdf');
    expect(simple.cabeceras['cache-control']).toBe('private, no-store');
    expect(String(simple.cabeceras['content-disposition'])).toMatch(
      /^inline; filename="certificado-de-trabajo-[\w-]+\.pdf"$/,
    );
    expect((simple.cuerpo as Buffer).subarray(0, 5).toString()).toBe('%PDF-');
    expect(pedido.estado).toBe(200);
    expect((pedido.cuerpo as Buffer).length).toBeGreaterThan((simple.cuerpo as Buffer).length);
  });

  it('cada impresión del certificado queda en la auditoría con los apartados que llevaba y sin sus textos', async () => {
    const rastro = await comoPropietario<{ anterior: Record<string, boolean>; usuario_id: string | null }>(
      `select anterior, usuario_id from core.auditoria
        where recurso = 'planilla.certificados-de-trabajo' and registro_id = $1 and accion = 'imprimir'
        order by creado_en`,
      [escenario.relacionId],
    );

    expect(rastro.map((fila) => fila.anterior)).toEqual([
      { eficiencia: false, conducta: false, causa: false },
      { eficiencia: true, conducta: true, causa: true },
    ]);
    expect(rastro.every((fila) => fila.usuario_id !== null)).toBe(true);
    expect(JSON.stringify(rastro)).not.toContain('Muy buena');
    const permanente = await comoPropietario(
      `select 1 from core.recursos_de_auditoria_permanente where recurso in ('planilla.certificados-de-trabajo', 'planilla.constancias')`,
      [],
    );
    expect(permanente).toHaveLength(2);
  });

  it('exige ver trabajadores y ver montos, y una relación ajena o inexistente no se encuentra', async () => {
    const sinDinero = await certificado(sinMontos, escenario.relacionId);
    const sinPermiso = await certificado(sinVer, escenario.relacionId);
    const inexistente = await certificado(cuenta.propietario, escenario.trabajadorId);

    expect(sinDinero.estado).toBe(400);
    expect(sinDinero.cuerpo.error.codigo).toBe('montos_sin_permiso');
    expect(sinPermiso.estado).toBe(403);
    expect(inexistente.estado).toBe(404);
  });

  it('rechaza textos pedidos de más de 300 letras', async () => {
    const largo = 'a'.repeat(301);

    const respuesta = await certificado(cuenta.propietario, escenario.relacionId, `?eficiencia=${largo}`);

    expect(respuesta.estado).toBe(400);
  });

  it('al crear el finiquito la respuesta trae la línea fija del embargo judicial', async () => {
    const creada = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/finiquito`, {
      grupoDePagoId: escenario.grupoDePagoId,
      desde: FIN,
      hasta: FIN,
    });

    expect(creada.estado).toBe(201);
    finiquitoId = creada.cuerpo.id;
    expect(creada.cuerpo.advertencia).toBe(
      'Si la persona tiene embargo judicial, retenga lo que ordena el juzgado e infórmele la terminación.',
    );
  });

  it('con el concepto ISR en la condición y vacaciones compensadas, el recibo avisa que el ISR se revise', async () => {
    // La condición ya tiene recibos y su disparador la protege: la prueba la prepara saltándolo, como dueño de la base.
    await comoPropietario(
      `begin; set local session_replication_role = replica;
       insert into planilla.conceptos_de_condicion (empresa_id, condicion_id, concepto_id, localidad_id, grupo_de_pago_id, valor)
       select c.empresa_id, c.id, k.id, c.localidad_id, c.grupo_de_pago_id, 400
         from planilla.condiciones c
         join planilla.conceptos k on k.empresa_id = c.empresa_id and k.clave_de_sistema = 'isr'
        where c.relacion_id = '${escenario.relacionId}';
       commit;`,
      [],
    );

    const calculada = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${finiquitoId}/calcular`, {});
    const recibos = (await cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${finiquitoId}/recibos`)).cuerpo;

    expect(calculada.estado, JSON.stringify(calculada.cuerpo)).toBe(200);
    const codigos = recibos[0].avisos.map((aviso: { codigo: string }) => aviso.codigo);
    expect(codigos).toContain('isr_de_finiquito_por_revisar');
  });

  it('con un concepto de Aguinaldo o Bono 14 fijo en la condición, el recibo avisa del posible doble pago', async () => {
    await comoPropietario(
      `begin; set local session_replication_role = replica;
       insert into planilla.conceptos_de_condicion (empresa_id, condicion_id, concepto_id, localidad_id, grupo_de_pago_id, valor)
       select c.empresa_id, c.id, (select k.id from planilla.conceptos k
                                    where k.empresa_id = c.empresa_id and k.naturaleza in ('aguinaldo', 'bono_14') limit 1),
              c.localidad_id, c.grupo_de_pago_id, 100
         from planilla.condiciones c
        where c.relacion_id = '${escenario.relacionId}';
       commit;`,
      [],
    );

    const calculada = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${finiquitoId}/calcular`, {});
    const recibos = (await cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${finiquitoId}/recibos`)).cuerpo;

    expect(calculada.estado, JSON.stringify(calculada.cuerpo)).toBe(200);
    const codigos = recibos[0].avisos.map((aviso: { codigo: string }) => aviso.codigo);
    expect(codigos).toContain('prestacion_por_condicion_por_revisar');
  });
});
