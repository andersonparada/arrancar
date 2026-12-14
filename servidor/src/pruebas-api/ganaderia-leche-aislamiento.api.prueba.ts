import { sql } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';
import { enTransaccionSegura } from '../modulos/core/compartido/pruebas/en-transaccion-segura.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let contexto: { empresaId: string; cuentaId: string; usuarioId: string; recursosAlcanceTotal: string[] };
let localidadPropia: string;
let localidadAjena: string;
let hembraPropia: string;
let hembraAjena: string;
let ordenoPropio: string;
let ordenoAjeno: string;

const alta = (localidadId: string, arete: string) => ({
  arete,
  especie: 'bovino',
  sexo: 'hembra',
  proposito: 'leche',
  categoria: 'vaca',
  fechaDeNacimiento: '2022-03-01',
  fechaDeAlta: '2026-09-01',
  localidadId,
  fierroAjeno: 'Fierro X',
});

const sembrarFinca = async (localidadId: string, arete: string) => {
  const hembra = (await cuenta.propietario.post('/api/ganaderia/animales', alta(localidadId, arete))).cuerpo.animal.id;
  await cuenta.propietario.post('/api/ganaderia/controles-lecheros', {
    hembraId: hembra,
    fecha: '2026-10-10',
    litros: '12',
  });
  const datos = {
    localidadId,
    fecha: '2026-10-10',
    turno: 'manana',
    litrosTotales: '50',
    litrosEntregados: '50',
    entregas: [{ comprador: 'Planta', litros: '50' }],
  };
  const ordeno = (await cuenta.propietario.post('/api/ganaderia/ordenos', datos)).cuerpo.ordeno.id;
  return { hembra: hembra as string, ordeno: ordeno as string };
};

/** El mensaje de PostgreSQL: Drizzle envuelve el error y deja el original en `cause`. */
const rechazo = async (promesa: Promise<unknown>): Promise<string> => {
  try {
    await promesa;
  } catch (error) {
    const origen = (error as { cause?: Error }).cause ?? (error as Error);
    return origen.message;
  }
  return 'no se rechazó';
};

const comoEncargado = <T>(consulta: (ejecutar: (texto: string) => Promise<unknown[]>) => Promise<T>) =>
  enTransaccionSegura(contexto, (tx) => consulta(async (texto) => (await tx.execute(sql.raw(texto))).rows));

beforeAll(async () => {
  const modulos = ['terceros', 'parcelas', 'ganaderia'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Aislamiento leche', usuario: 'propietarioaislaleche', modulos });
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: cuenta.empresaId });
  const clave = 'ganaderia.leche.control_por_vaca';
  await entorno.soporte.put(`/api/configuracion/${clave}`, { nivel: 'empresa', valor: true });
  const permisos = ['ganaderia.leche.ver', 'empresas.localidades.ver', 'empresas.localidades.crear'];
  const encargado = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Enc',
    apellidos: 'Leche',
    permisos: [...permisos, 'empresas.tipos-de-localidad.ver'],
  });
  const usuarioId = (await encargado.get('/api/sesion')).cuerpo.usuario.id as string;
  contexto = { empresaId: cuenta.empresaId, cuentaId: cuenta.cuentaId, usuarioId, recursosAlcanceTotal: [] };
  localidadPropia = await crearLocalidadDePrueba(encargado, 'LAI-1');
  localidadAjena = await crearLocalidadDePrueba(cuenta.propietario, 'LAI-2');
  ({ hembra: hembraPropia, ordeno: ordenoPropio } = await sembrarFinca(localidadPropia, 'LP1'));
  ({ hembra: hembraAjena, ordeno: ordenoAjeno } = await sembrarFinca(localidadAjena, 'LJ1'));
});

describe('controles_lecheros se aísla por la finca de la hembra', () => {
  it('lee solo los de su finca y no cambia ni borra los de otra', async () => {
    await comoEncargado(async (ejecutar) => {
      const de = (id: string) => `hembra_id = '${id}'`;
      expect(await ejecutar(`select 1 from ganaderia.controles_lecheros where ${de(hembraAjena)}`)).toHaveLength(0);
      expect(await ejecutar(`select 1 from ganaderia.controles_lecheros where ${de(hembraPropia)}`)).toHaveLength(1);
      const cambiar = `update ganaderia.controles_lecheros set litros = 1 where ${de(hembraAjena)} returning id`;
      const borrar = `delete from ganaderia.controles_lecheros where ${de(hembraAjena)} returning id`;
      expect(await ejecutar(cambiar)).toHaveLength(0);
      expect(await ejecutar(borrar)).toHaveLength(0);
    });
  });

  it('no inserta con la hembra de otra finca', async () => {
    const insertar = `insert into ganaderia.controles_lecheros (empresa_id, hembra_id, fecha, litros)
      values ('${cuenta.empresaId}', '${hembraAjena}', '2030-01-01', 5)`;

    expect(await rechazo(comoEncargado((ejecutar) => ejecutar(insertar)))).toMatch(/row-level security/);
  });
});

describe('ordenos y entregas_de_leche se aíslan por finca', () => {
  it('el encargado lee los ordeños y las entregas de su finca y no los de otra', async () => {
    await comoEncargado(async (ejecutar) => {
      const ordenos = (id: string) => `select 1 from ganaderia.ordenos where id = '${id}'`;
      const entregas = (id: string) => `select 1 from ganaderia.entregas_de_leche where ordeno_id = '${id}'`;
      expect(await ejecutar(ordenos(ordenoAjeno))).toHaveLength(0);
      expect(await ejecutar(ordenos(ordenoPropio))).toHaveLength(1);
      expect(await ejecutar(entregas(ordenoAjeno))).toHaveLength(0);
      expect(await ejecutar(entregas(ordenoPropio))).toHaveLength(1);
    });
  });

  it('no cambia ni borra el ordeño ni las entregas de otra finca', async () => {
    await comoEncargado(async (ejecutar) => {
      const ordeno = `update ganaderia.ordenos set observaciones = 'X' where id = '${ordenoAjeno}' returning id`;
      const entrega = `update ganaderia.entregas_de_leche set referencia = 'X' where ordeno_id = '${ordenoAjeno}' returning id`;
      const borrar = `delete from ganaderia.entregas_de_leche where ordeno_id = '${ordenoAjeno}' returning id`;
      expect(await ejecutar(ordeno)).toHaveLength(0);
      expect(await ejecutar(entrega)).toHaveLength(0);
      expect(await ejecutar(borrar)).toHaveLength(0);
    });
  });

  it('no inserta ordeños en una finca ajena ni entregas con el ordeño de otra finca', async () => {
    const campos = '(empresa_id, localidad_id, fecha, turno, litros_totales, litros_entregados)';
    const ordeno = `insert into ganaderia.ordenos ${campos} values ('${cuenta.empresaId}', '${localidadAjena}', '2030-01-01', 'unico', 5, 5)`;
    const entrega = `insert into ganaderia.entregas_de_leche (empresa_id, ordeno_id, comprador, litros)
      values ('${cuenta.empresaId}', '${ordenoAjeno}', 'X', 5)`;

    expect(await rechazo(comoEncargado((ejecutar) => ejecutar(ordeno)))).toMatch(/row-level security/);
    expect(await rechazo(comoEncargado((ejecutar) => ejecutar(entrega)))).toMatch(/row-level security/);
  });
});
