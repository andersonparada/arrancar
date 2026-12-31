import { configuracion } from '../../core/configuracion/contexto.js';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { AvisosDeLaCuentaDrizzle } from '../../core/identidad/infraestructura/persistencia/avisos-de-la-cuenta.drizzle.js';
import { RepositorioUsuariosDrizzle } from '../../core/identidad/infraestructura/persistencia/repositorio-usuarios.drizzle.js';
import { ModulosActivosDeLaCuentaEnRegistro } from '../../core/mediador/infraestructura/modulos-activos-de-la-cuenta-en-registro.js';
import { ConsultarAnulacionesPasadas } from '../aplicacion/casos-uso/factura-electronica/consultar-anulaciones-pasadas.js';
import { AvisoDeAnulacionPorCorreo } from '../infraestructura/aviso-de-anulacion-por-correo.js';
import { nombreDeLaEmpresaEnCurso } from '../infraestructura/persistencia/nombre-de-la-empresa.consulta.js';
import { queEntranALaEmpresa } from '../infraestructura/persistencia/usuarios-de-la-empresa.consulta.js';
import { consultasDeFacturasParaReportes } from '../infraestructura/persistencia/reportes-de-ventas/facturas-electronicas.consulta.js';
import { guardiaDeFunciones } from './funciones.js';

export function avisoDeAnulacionDelPasado(): AvisoDeAnulacionPorCorreo {
  const { bandeja, unidadDeTrabajo } = dependenciasCompartidas();
  return new AvisoDeAnulacionPorCorreo({
    ...{ bandeja, unidadDeTrabajo, nombreDeLaEmpresa: nombreDeLaEmpresaEnCurso, queEntranALaEmpresa },
    soloLaEmpresa: async ({ cuentaId, empresaId }) => {
      const clave = 'cuentas-por-cobrar.fel.aviso_de_anulacion_a';
      return (await configuracion.lector.obtener(clave, { cuentaId, empresaId })) === 'solo_la_empresa';
    },
    avisos: new AvisosDeLaCuentaDrizzle(),
    usuarios: new RepositorioUsuariosDrizzle(),
  });
}

export function consultarAnulacionesPasadas(): ConsultarAnulacionesPasadas {
  return new ConsultarAnulacionesPasadas({
    guardia: guardiaDeFunciones(),
    reloj: dependenciasCompartidas().reloj,
    modulos: new ModulosActivosDeLaCuentaEnRegistro(),
    avisos: new AvisosDeLaCuentaDrizzle(),
    facturas: consultasDeFacturasParaReportes(),
  });
}
