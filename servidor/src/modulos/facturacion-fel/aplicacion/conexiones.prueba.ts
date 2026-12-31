import { beforeEach, describe, expect, it } from 'vitest';
import {
  AuditoriaEnMemoria,
  operadorDePrueba,
  RelojFijo,
  UnidadDeTrabajoEnMemoria,
} from '../../core/compartido/pruebas/dobles-compartidos.js';
import type { CifradorDeSecretos } from '../../core/secretos/aplicacion/puertos/cifrador-de-secretos.js';
import { CertificadorQueTraduce } from '../pruebas/certificador-que-traduce.js';
import { conexionDePrueba, ConexionesEnMemoria } from '../pruebas/conexiones-en-memoria.js';
import { respuestaDe, transporteQueContesta } from '../pruebas/contrato-de-certificador.soporte.js';
import { AlmacenDeCredenciales } from './almacen-de-credenciales.js';
import { ActivarConexion } from './casos-uso/conexiones/activar-conexion.js';
import { CerrarConexion } from './casos-uso/conexiones/cerrar-conexion.js';
import { GuardarCredenciales } from './casos-uso/conexiones/guardar-credenciales.js';
import { ListarConexiones } from './casos-uso/conexiones/listar-conexiones.js';
import { ProbarConexion } from './casos-uso/conexiones/probar-conexion.js';
import type { CertificadoresDisponibles } from './puertos/servicios-de-conexion.js';

/** Cifrador de mentira: deja ver con qué contexto y con qué llave se cifró. */
const cifradorCon = (version: number): CifradorDeSecretos => ({
  disponible: true,
  esVigente: (secreto) => secreto.versionDeClave === version,
  cifrar: (texto, contexto) => ({
    cifrado: Buffer.from(JSON.stringify([contexto, texto])),
    iv: Buffer.alloc(12),
    versionDeClave: version,
  }),
  descifrar: (secreto, contexto) => {
    const [suyo, texto] = JSON.parse(secreto.cifrado.toString()) as [string, string];
    if (suyo !== contexto) throw new Error('contexto ajeno');
    return texto;
  },
});

const operador = operadorDePrueba();
const unidadDeTrabajo = new UnidadDeTrabajoEnMemoria();
const cifrador = cifradorCon(1);
const nit = { obtener: async () => '12345679' };
let repositorio: ConexionesEnMemoria;
let auditoria: AuditoriaEnMemoria;
let avisos: string[];
let peticiones: ReturnType<typeof transporteQueContesta>['peticiones'];
let certificadores: CertificadoresDisponibles;

beforeEach(() => {
  repositorio = new ConexionesEnMemoria();
  repositorio.conexiones = [conexionDePrueba()];
  auditoria = new AuditoriaEnMemoria();
  avisos = [];
  const doble = transporteQueContesta(() => respuestaDe('{"uuid":"ok"}'));
  peticiones = doble.peticiones;
  const certificador = new CertificadorQueTraduce(doble.transporte);
  certificadores = {
    habilitados: async () => [certificador],
    de: () => certificador,
    segundosDeEspera: async () => 30,
  };
});

const comunes = () => ({ unidadDeTrabajo, repositorio, auditoria, certificadores, nit });

function guardar(credenciales: Record<string, string> = { llave: 'super-secreta' }, contrasena = 'mia') {
  const confirmacion = {
    confirmar: async (_: unknown, escrita: string) => {
      if (escrita !== 'mia') throw new Error('contraseña mala');
    },
  };
  const aviso = { avisar: async (_: unknown, { id }: { id: string }) => void avisos.push(id) };
  return new GuardarCredenciales({ ...comunes(), confirmacion, aviso, cifrador }).ejecutar(operador, {
    conexionId: 'c1',
    contrasena,
    credenciales,
  });
}

const cierre = ({ rechazadas = 0, formas = 0 } = {}) =>
  new CerrarConexion({
    ...comunes(),
    solicitudes: { contarSinResolver: async () => 0, contarRechazadasSinResolver: async () => rechazadas },
    formas: { de: async () => Array.from({ length: formas }, () => ({ nombre: 'F', tipoDte: 'FACT', activa: false })) },
  });
const probar = () => new ProbarConexion({ ...comunes(), cifrador }).ejecutar(operador, { conexionId: 'c1' });
const activar = () =>
  new ActivarConexion({ ...comunes(), reloj: new RelojFijo('2027-01-04') }).ejecutar(operador, {
    conexionId: 'c1',
  });

describe('conexiones', () => {
  it('guarda cifrado, avisa y ni la lista ni la auditoría llevan el valor', async () => {
    await guardar();

    const lista = await new ListarConexiones(comunes()).ejecutar(operador);
    expect(lista[0]!.credenciales).toMatchObject([{ campo: 'llave', guardada: true, cambiadaPor: 'dueno' }]);
    expect(JSON.stringify([lista, auditoria.entradas])).not.toContain('super-secreta');
    expect(auditoria.entradas).toMatchObject([{ anterior: { credencialesCambiadas: ['llave'] } }]);
    expect(repositorio.guardadas[0]!.cifrado.toString()).toContain(
      `facturacion-fel.credenciales|${operador.empresaId}|c1|llave`,
    );
    expect(avisos).toEqual(['c1']);
  });

  it('sin la contraseña o con un campo que no pide, no guarda nada', async () => {
    await expect(guardar(undefined, 'otra')).rejects.toThrow('contraseña mala');
    await expect(guardar({ usuario: 'x' })).rejects.toThrow('que pide este certificador');
    expect(repositorio.guardadas).toEqual([]);
  });

  it('se activa solo con las credenciales y una prueba que respondió; queda con el NIT fijo', async () => {
    await expect(activar()).rejects.toThrow('Falta guardar: Llave');
    await guardar();
    await expect(activar()).rejects.toThrow('Probar');

    expect(await probar()).toMatchObject({ correcta: true });
    await activar();

    expect(repositorio.conexiones[0]).toMatchObject({ estado: 'activa', nitDelEmisor: '12345679' });
    expect(JSON.stringify(peticiones[0]!.cabeceras)).toBe('{"authorization":"[oculto]"}');
  });

  it('cambiar la credencial obliga a probar otra vez', async () => {
    await guardar();
    await probar();

    await guardar({ llave: 'nueva' });

    expect(repositorio.conexiones[0]).toMatchObject({ probadaEn: null, resultadoDeLaPrueba: null });
  });

  it.each([
    ['cambiar la credencial', () => guardar({ llave: 'nueva' }), 'cambiaron mientras se probaba'],
    [
      'cerrar la conexión',
      () =>
        cierre().ejecutar(operador, {
          conexionId: 'c1',
        }),
      'no se puede probar',
    ],
  ])('%s durante la llamada descarta el resultado', async (_, mientras, mensaje) => {
    await guardar();
    const certificador = certificadores.de('traductor')!;
    certificador.probarConexion = async () => {
      await mientras();
      return { correcta: true, mensaje: 'ok' };
    };

    await expect(probar()).rejects.toThrow(mensaje);
    expect(repositorio.conexiones[0]).toMatchObject({ probadaEn: null, resultadoDeLaPrueba: null });
  });

  it('una de operación no se activa mientras el catálogo esté por confirmar', async () => {
    repositorio.conexiones = [conexionDePrueba({ uso: 'operacion' })];
    await guardar();
    await probar();

    await expect(activar()).rejects.toThrow(expect.objectContaining({ codigo: 'catalogo_por_confirmar' }));
  });

  it('cerrar borra las credenciales, deja rastro y ya no admite cambios', async () => {
    await guardar();

    await cierre().ejecutar(operador, {
      conexionId: 'c1',
    });

    expect(repositorio.guardadas).toEqual([]);
    expect(auditoria.entradas.at(-1)).toMatchObject({
      accion: 'cerrar',
      anterior: { credencialesBorradas: ['llave'] },
    });
    await expect(guardar()).rejects.toThrow(expect.objectContaining({ codigo: 'conexion_no_disponible' }));
  });

  it('con facturas rechazadas sin resolver solo cierra si otra activa puede sustituirlas', async () => {
    const otra = conexionDePrueba({ id: 'c2', uso: 'operacion', estado: 'activa' });
    const cerrar = (formas: number) => cierre({ rechazadas: 2, formas }).ejecutar(operador, { conexionId: 'c1' });
    const conRechazadas = expect.objectContaining({ codigo: 'conexion_con_rechazadas_sin_resolver' });

    await expect(cerrar(0)).rejects.toThrow(conRechazadas);
    repositorio.conexiones = [...repositorio.conexiones, otra];
    await expect(cerrar(1)).rejects.toThrow(conRechazadas);
    await cerrar(0);

    expect(repositorio.conexiones[0]).toMatchObject({ estado: 'cerrada' });
  });

  it('al rotar la llave recifra lo de cada empresa y cuenta lo que no pudo', async () => {
    await guardar();
    const almacen = new AlmacenDeCredenciales({
      empresas: { todas: async () => [operador] },
      unidadDeTrabajo,
      repositorio,
    });
    const nuevo = cifradorCon(2);

    expect(await almacen.recifrar({ ...nuevo, descifrar: cifrador.descifrar })).toEqual({ recifrados: 1, faltan: 0 });
    expect(repositorio.guardadas[0]!.versionDeClave).toBe(2);
    const sinLaAnterior = cifradorCon(3);
    const falla = () => {
      throw new Error('sin llave');
    };
    expect(await almacen.recifrar({ ...sinLaAnterior, descifrar: falla })).toEqual({ recifrados: 0, faltan: 1 });
  });
});
