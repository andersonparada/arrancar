import { describe, expect, it } from 'vitest';
import { operadorDePrueba, UnidadDeTrabajoEnMemoria } from '../../core/compartido/pruebas/dobles-compartidos.js';
import type { MensajePorEncolar } from '../../core/correo/aplicacion/bandeja-de-salida.js';
import { normalizarDestinatarios } from '../../core/correo/dominio/destinatarios-de-correo.js';
import { CupoDeCorreosAgotado } from '../../core/correo/dominio/errores-de-la-bandeja.js';
import { DireccionNoUtilizable } from '../../core/correo/dominio/errores-de-correo.js';
import { AvisoDeCredencialPorCorreo } from './aviso-de-credencial.js';

const IDS = Array.from({ length: 11 }, (_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`);
const correoDe = (id: string) => `persona${IDS.indexOf(id)}@finca.com.gt`;

interface Caso {
  /** Con qué error responde la bandeja a un mensaje. */
  rechazar?: (mensaje: MensajePorEncolar) => Error | null;
  desactivados?: readonly string[];
}

function avisar({ rechazar = () => null, desactivados = [] }: Caso = {}) {
  const encolados: string[][] = [];
  const aviso = new AvisoDeCredencialPorCorreo({
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    avisos: { conAccesoTotal: async () => IDS },
    usuarios: {
      buscar: async (id) =>
        ({
          instantanea: () => ({
            activo: !desactivados.includes(id.valor),
            nombres: 'Ana',
            apellidos: 'López',
            correo: { valor: correoDe(id.valor) },
            nombreDeUsuario: { valor: 'alopez' },
          }),
        }) as never,
    },
    nombreDeLaEmpresa: async () => 'La Prueba',
    bandeja: {
      encolar: async (_, mensaje) => {
        const lista = normalizarDestinatarios(mensaje.destinatarios);
        const error = rechazar(mensaje);
        if (error) throw error;
        encolados.push(lista.map((uno) => uno.direccion.valor));
        return null as never;
      },
    },
  });
  const operador = { ...operadorDePrueba(), usuarioId: IDS[0]! };
  return { encolados, hecho: aviso.avisar(operador, { id: 'c1', nombre: 'Mi certificador' }) };
}

describe('aviso por correo del cambio de credencial', () => {
  it('con 11 personas con acceso total sale en dos tandas', async () => {
    const { encolados, hecho } = avisar();

    await hecho;

    expect(encolados.map((tanda) => tanda.length)).toEqual([10, 1]);
  });

  it('no le escribe a quien está desactivado aunque conserve el rol', async () => {
    const { encolados, hecho } = avisar({ desactivados: [IDS[1]!] });

    await hecho;

    expect(encolados.flat()).toHaveLength(10);
    expect(encolados.flat()).not.toContain(correoDe(IDS[1]!));
  });

  it.each([new CupoDeCorreosAgotado('destinatario'), new DireccionNoUtilizable()])(
    'un rechazo esperado (%s) no tumba el guardado ni calla a los demás',
    async (error) => {
      const conLaPrimera = ({ destinatarios }: MensajePorEncolar) =>
        destinatarios.some((uno) => uno.direccion === correoDe(IDS[0]!)) ? error : null;
      const { encolados, hecho } = avisar({ rechazar: conLaPrimera });

      await hecho;

      expect(encolados.flat()).toHaveLength(10);
    },
  );

  it('un fallo inesperado sí se propaga', async () => {
    await expect(avisar({ rechazar: () => new Error('sin base') }).hecho).rejects.toThrow('sin base');
  });
});
