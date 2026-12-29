import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type {
  FormaConCertificadorDto,
  ModulosQueSeConsultan,
  RepositorioFormasConCertificador,
} from '../../puertos/puertos-de-formas-con-certificador.js';
import { esCambiaria } from '../../../dominio/venta-con-factura.js';
import { CasoDeUsoConFuncion, exento, type GuardiaDeFunciones } from '../../guardia-de-funciones.js';

interface Dependencias {
  guardia: GuardiaDeFunciones;
  repositorio: Pick<RepositorioFormasConCertificador, 'listar' | 'conexionDisponible'>;
  modulos: ModulosQueSeConsultan;
}

/** Como el mostrador entiende una forma: con qué cajas y usuarios se ofrece y que se certifica. */
const paraElMostrador = (forma: FormaConCertificadorDto) => ({
  id: forma.id,
  nombre: forma.nombre,
  activa: true,
  clase: 'formal' as const,
  certificador: true,
  admiteCredito: forma.admiteCredito,
  // No sirve para cobrar de contado: el mostrador no la propone.
  soloAlCredito: esCambiaria(forma.tipoDte),
  tituloDelComprobante: 'Comprobante de venta',
  plantilla: 'ticket_80' as const,
  aplicaATodasLasCajas: forma.aplicaATodasLasCajas,
  aplicaATodosLosUsuarios: forma.aplicaATodosLosUsuarios,
  cajas: forma.cajas.map((cajaId) => ({ cajaId, predeterminada: false })),
  usuarios: forma.usuarios,
});

export type FormaParaCertificar = ReturnType<typeof paraElMostrador>;

export class ListarFormasParaCertificar extends CasoDeUsoConFuncion<void, FormaParaCertificar[]> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: Dependencias) {
    super(dependencias.guardia);
  }

  /** Vacía sin Factura electrónica o Libro de ventas; sin conexión activa, la forma no se ofrece. */
  protected async correr(operador: Operador): Promise<FormaParaCertificar[]> {
    const { repositorio, modulos } = this.dependencias;
    if (!(await modulos.estanActivos(operador))) return [];
    const ofrecidas: FormaParaCertificar[] = [];
    for (const forma of await repositorio.listar()) {
      if (forma.activa && (await repositorio.conexionDisponible(forma.conexionId)))
        ofrecidas.push(paraElMostrador(forma));
    }
    return ofrecidas;
  }
}
