import { Readable } from 'node:stream';
import { beforeEach, describe, expect, it } from 'vitest';
import type { DocumentosProtegidos } from '../../../../core/compartido/aplicacion/documentos-protegidos.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import {
  AuditoriaEnMemoria,
  PublicadorEventosEnMemoria,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { ActaDePerdidaAnulada, PerdidaInvalida } from '../../../dominio/errores-de-perdidas.js';
import { Perdida } from '../../../dominio/perdida.js';
import type { SoporteDePerdida } from '../../../dominio/datos-de-perdida.js';
import { cicloDePrueba } from '../../../pruebas/ciclo-de-prueba.soporte.js';
import { CiclosEnMemoria } from '../../../pruebas/dobles-de-labores.js';
import { PerdidasEnMemoria } from '../../../pruebas/dobles-de-perdidas.js';
import { AbrirActaDePerdida, SubirActaDePerdida, type DependenciasDelActa } from './acta-de-perdida.js';

const operador = operadorDePrueba();

/** Guarda en memoria qué archivos existen: cada subida crea uno nuevo. */
class DocumentosEnMemoria {
  readonly guardados: string[] = [];
  readonly eliminados: string[] = [];
  revisiones = 0;

  async revisar() {
    this.revisiones += 1;
    return {};
  }

  async guardarRevisado() {
    const id = crypto.randomUUID();
    this.guardados.push(id);
    return {
      id,
      sha256: String(this.guardados.length).repeat(64),
      tipoMime: 'application/pdf',
      tamanoBytes: 1,
      paginas: 1,
    };
  }

  async eliminar(id: string) {
    this.eliminados.push(id);
  }

  async abrir() {
    return { tipoMime: 'application/pdf', tamanoBytes: 1, contenido: Readable.from(['x']) };
  }
}

let perdidas: PerdidasEnMemoria;
let auditoria: AuditoriaEnMemoria;
let publicador: PublicadorEventosEnMemoria;
let documentos: DocumentosEnMemoria;
let dependencias: DependenciasDelActa;
let ciclo: ReturnType<typeof cicloDePrueba>;

beforeEach(() => {
  ciclo = cicloDePrueba(operador.empresaId);
  perdidas = new PerdidasEnMemoria();
  auditoria = new AuditoriaEnMemoria();
  publicador = new PublicadorEventosEnMemoria();
  documentos = new DocumentosEnMemoria();
  dependencias = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    auditoria,
    reloj: { hoy: async () => '2026-10-01' },
    publicadorDeEventos: publicador,
    ciclos: new CiclosEnMemoria([ciclo]),
    repositorio: perdidas,
    consultas: perdidas,
    documentos: documentos as unknown as DocumentosProtegidos,
  } as unknown as DependenciasDelActa;
});

async function perdidaCon(soporte: SoporteDePerdida): Promise<Perdida> {
  const perdida = Perdida.registrar(
    {
      id: Identificador.nuevo<'Perdida'>(),
      empresaId: Identificador.desde(operador.empresaId),
      anio: 2026,
      numero: 3,
    },
    {
      cicloId: ciclo.id.valor,
      localidadId: ciclo.instantanea().localidadId,
      fecha: '2026-09-15',
      causa: 'granizo',
      detalle: null,
      parcelas: [{ parcelaId: crypto.randomUUID(), superficieCentesimas: 100 }],
      porcentajeCentesimas: null,
      montoCentavos: 25_000,
      soporte,
      referenciaDelSoporte: null,
    },
  );
  await perdidas.agregar(perdida);
  return perdida;
}

const subir = (perdida: Perdida, soporte: SoporteDePerdida | null = null, verCostos = true) =>
  new SubirActaDePerdida(dependencias).ejecutar(operador, {
    perdidaId: perdida.id.valor,
    contenido: Buffer.from('x'),
    nombre: 'acta.pdf',
    declaracion: { soporte, referencia: soporte ? 'Acta 12' : null },
    vista: { verCostos },
  });

describe('SubirActaDePerdida', () => {
  it('pone el acta, audita adjuntar y sin declarar soporte no reclasifica', async () => {
    const perdida = await perdidaCon('ninguno');

    const dto = await subir(perdida);

    expect(dto).toMatchObject({ tieneActa: true, soporte: 'ninguno', monto: '250.00' });
    expect(publicador.nombres()).toEqual([]);
    expect(auditoria.entradas).toEqual([
      expect.objectContaining({
        recurso: 'cultivos.perdidas',
        accion: 'adjuntar',
        anterior: expect.objectContaining({ tieneActa: false, habiaArchivo: false }),
      }),
    ]);
  });

  it('al declarar un acta a una pérdida sin ella anuncia la reclasificación, una sola vez', async () => {
    const perdida = await perdidaCon('informe_tecnico');

    await subir(perdida, 'acta_notarial');
    await subir(perdida, 'acta_de_la_sat');

    expect(publicador.nombres()).toEqual(['cultivos.perdida_reclasificada']);
    expect(publicador.publicados[0]!.datos).toMatchObject({
      conActa: true,
      soporte: 'acta_notarial',
      fecha: '2026-10-01',
      montoCentavos: 25_000,
    });
  });

  it('al reemplazar no borra el anterior y la auditoría dice cuál era y su huella', async () => {
    const perdida = await perdidaCon('acta_notarial');
    await subir(perdida);

    await subir(perdida);

    expect(documentos.eliminados).toEqual([]);
    expect(auditoria.entradas[1]!.anterior).toMatchObject({
      archivoId: documentos.guardados[0],
      sha256: '1'.repeat(64),
      habiaArchivo: true,
    });
  });

  it('no baja el soporte de una pérdida que ya tiene acta', async () => {
    const perdida = await perdidaCon('denuncia');

    await expect(subir(perdida, 'informe_tecnico')).rejects.toThrow(PerdidaInvalida);
  });

  it('una pérdida anulada no recibe acta y el archivo ni se revisa; una ajena no existe', async () => {
    const perdida = await perdidaCon('ninguno');
    perdida.anular({ fecha: '2026-10-01', motivo: 'error' });

    await expect(subir(perdida)).rejects.toThrow(ActaDePerdidaAnulada);
    expect(documentos.revisiones).toBe(0);
    await expect(new AbrirActaDePerdida(dependencias).ejecutar(operador, crypto.randomUUID())).rejects.toThrow(
      RecursoNoEncontrado,
    );
  });

  it('sin costos.ver la respuesta no trae el monto', async () => {
    const perdida = await perdidaCon('ninguno');

    expect((await subir(perdida, null, false)).monto).toBeNull();
  });

  it('abre el acta con un nombre armado por el servidor', async () => {
    const perdida = await perdidaCon('ninguno');
    await subir(perdida);

    const abierta = await new AbrirActaDePerdida(dependencias).ejecutar(operador, perdida.id.valor);

    expect(abierta.nombre).toBe('acta-de-perdida-2026-3.pdf');
  });
});
