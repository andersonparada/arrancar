/**
 * Carga inicial de Cultivos (CU-9, S-1, S-3, R-10): lo que se lee por funciones `security definer` no se recorta por la
 * localidad de quien pregunta, y los montos solo llegan a quien tiene `cultivos.costos.ver` y ve todas las localidades.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { dependenciasCompartidas } from '../modulos/core/compartido/infraestructura/dependencias-compartidas.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { armarEscenarioDeSiembras, type EscenarioDeSiembras } from './soporte/escenario-de-ciclos.js';
import {
  CORTE,
  INICIO,
  crearCicloDeMaiz,
  crearRubro,
  fijarInicio,
  mediador,
  operadorDe,
  preguntarACultivos,
  rutaDeSaldo,
} from './soporte/escenario-de-carga-inicial-de-cultivos.js';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { sinIdentificadores } from './soporte/sin-identificadores.js';

const entorno = usarEntornoApi();
let e: EscenarioDeSiembras;
let propietario: ClienteApi;
let localidadUno = '';
let localidadDos = '';
let sinSaldoUno = '';
let sinSaldoDos = '';
let unaLocalidad: ClienteApi;
let sinCostos: ClienteApi;
let todasConCostos: ClienteApi;

async function cargar(cicloId: string, renglon: { rubroId: string; monto: string }, fechaDeCorte = CORTE) {
  const respuesta = await propietario.post(rutaDeSaldo(cicloId), { fechaDeCorte, renglones: [renglon] });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
}

async function usuarioCon(nombres: string, permisos: string[], localidadIds: string[]): Promise<ClienteApi> {
  const usuario = await crearUsuarioConPermisos(entorno, e.cuenta, { nombres, apellidos: 'Localidad', permisos });
  const usuarioId = (await usuario.get('/api/sesion')).cuerpo.usuario.id as string;
  const acceso = await propietario.put(`/api/empresas/localidades/accesos/${usuarioId}`, { localidadIds });
  expect(acceso.estado).toBe(200);
  return usuario;
}

const revisar = (usuario?: ClienteApi) =>
  preguntarACultivos(
    e,
    (operador) =>
      mediador.preguntarATodos(operador, 'empresas.revisar_cierre_de_carga', {
        empresaId: operador.empresaId,
        fechaDeInicio: INICIO,
      }),
    usuario,
  );
const saldos = (usuario?: ClienteApi, fecha = CORTE) =>
  preguntarACultivos(
    e,
    (operador) =>
      mediador.preguntarATodos(operador, 'contabilidad.saldos_de_auxiliares', { fecha, proposito: 'apertura' }),
    usuario,
  );
const cifra = (revision: Awaited<ReturnType<typeof revisar>>, clave: string) =>
  revision!.cifras.find((c) => c.clave === clave)?.valor;

beforeAll(async () => {
  e = await armarEscenarioDeSiembras(entorno, 'cargalocalidades');
  propietario = e.cuenta.propietario;
  localidadUno = e.localidadId;
  localidadDos = await crearLocalidadDePrueba(propietario, 'SIE-2');
  const rubro = await crearRubro(e);
  await fijarInicio(e);
  const enDos = { ...e, localidadId: localidadDos };
  await cargar(await crearCicloDeMaiz(e), { rubroId: rubro, monto: '100.00' }, '2026-06-30');
  await cargar(await crearCicloDeMaiz(enDos), { rubroId: rubro, monto: '250.00' });
  sinSaldoUno = await crearCicloDeMaiz(e);
  sinSaldoDos = await crearCicloDeMaiz(enDos);
  unaLocalidad = await usuarioCon('Unalocalidadcosto', ['cultivos.costos.ver'], [localidadUno]);
  sinCostos = await usuarioCon('Sincostoslocal', ['cultivos.ciclos.ver'], [localidadUno]);
  todasConCostos = await usuarioCon('Todasconcostos', ['cultivos.costos.ver'], [localidadUno, localidadDos]);
});

describe('la revisión del cierre de la carga', () => {
  it('quien tiene costos.ver y ve todas las localidades recibe las cifras de toda la empresa', async () => {
    const revision = await revisar(todasConCostos);

    expect(cifra(revision, 'total_cultivos_en_proceso')).toBe('350.00');
    expect(revision!.hallazgos.map((h) => h.codigo)).not.toContain('cifras_de_costo_reservadas');
  });

  it('quien tiene costos.ver pero ve una sola localidad no recibe cifras de monto y sale el aviso', async () => {
    const revision = await revisar(unaLocalidad);

    expect(revision!.cifras).toEqual([]);
    expect(revision!.hallazgos).toContainEqual(
      expect.objectContaining({
        codigo: 'cifras_de_costo_reservadas',
        nivel: 'aviso',
        mensaje: 'Las cifras de costo las revisa quien tenga permiso de costos y vea todas las localidades.',
      }),
    );
  });

  it('sin costos.ver tampoco, y el resumen no lleva montos', async () => {
    const revision = await revisar(sinCostos);

    expect(revision!.cifras).toEqual([]);
    expect(sinIdentificadores(revision)).not.toMatch(/350|250\.00|100\.00/);
  });

  it('los avisos nombran solo lo que el usuario ve y cuentan el resto de la empresa', async () => {
    const revision = await revisar(unaLocalidad);
    const sinNombrar = revision!.hallazgos.filter((h) => h.codigo === 'ciclo_sin_saldo_inicial_sin_nombrar');
    const nombrados = revision!.hallazgos.filter((h) => h.codigo === 'ciclo_sin_saldo_inicial');
    const delPropietario = await revisar();

    expect(nombrados.map((h) => h.registro?.id)).toEqual([sinSaldoUno]);
    expect(sinNombrar).toHaveLength(1);
    expect(sinNombrar[0]!.mensaje).toContain('1 ciclo más');
    expect(
      delPropietario!.hallazgos
        .filter((h) => h.codigo === 'ciclo_sin_saldo_inicial')
        .map((h) => h.registro?.id)
        .sort(),
    ).toEqual([sinSaldoUno, sinSaldoDos].sort());
    expect(revision!.resumen).toBe(delPropietario!.resumen);
  });
});

describe('lo que Cultivos responde a Contabilidad', () => {
  it('quien ve una sola localidad recibe los saldos de todas, y con costos.ver no se reservan', async () => {
    const respuesta = await saldos(unaLocalidad);

    expect(respuesta!.montosReservados).toBe(false);
    expect(respuesta!.lineas.find((l) => l.rol === 'cultivos_en_proceso' && l.llave === e.anualId)?.montoCentavos).toBe(
      35_000,
    );
  });

  it('sin costos.ver se reservan los montos, pero las líneas del asiento van completas', async () => {
    const respuesta = await saldos(sinCostos);

    expect(respuesta!.montosReservados).toBe(true);
    expect(respuesta!.lineas.find((l) => l.rol === 'cultivos_en_proceso')?.montoCentavos).toBe(35_000);
  });
});

describe('la fecha de inicio de la empresa', () => {
  const cambiarComo = async (usuario: ClienteApi, fechaDeInicio: string) => {
    const operador = await operadorDe(e, usuario);
    return dependenciasCompartidas().unidadDeTrabajo.ejecutar(operador, () =>
      mediador.avisar(operador, 'empresas.fecha_de_inicio_por_cambiar', {
        empresaId: e.cuenta.empresaId,
        fechaDeInicio,
      }),
    );
  };

  it('un corte de una localidad que quien cambia no ve también la frena, y una fecha posterior a todos pasa', async () => {
    await expect(cambiarComo(unaLocalidad, '2026-12-20')).rejects.toMatchObject({
      codigo: 'fecha_de_inicio_con_saldos_de_cultivos',
    });
    await expect(cambiarComo(unaLocalidad, INICIO)).resolves.toBeUndefined();
  });
});
