import { createRouter, createWebHistory } from 'vue-router';
import { SESION_VENCIDA, motivoDeSalida } from './modulos/core/acceso/motivo-de-salida';
import { RUTA_DE_CONTRASENA, resolverAcceso } from './modulos/core/acceso/reglas-de-acceso';
import { usarApariencia } from './modulos/core/almacenes/apariencia';
import { usarSesion } from './modulos/core/almacenes/sesion';
import { clienteHttp } from './modulos/core/servicios/cliente-http';
import DisenoPrincipal from './modulos/core/disenos/DisenoPrincipal.vue';
import {
  RUTA_DEL_MOSTRADOR,
  almacenDeBloqueo,
  desvioPorBloqueo,
  quitarBloqueo,
} from './modulos/cuentas-por-cobrar/composables/estado-de-bloqueo';
import { modulosCliente } from './modulos/indice';
import { VENTANAS_CORE } from './modulos/core/textos';

export const enrutador = createRouter({
  history: createWebHistory(),
  scrollBehavior: () => ({ top: 0 }),
  routes: [
    {
      path: '/iniciar-sesion',
      name: 'iniciar-sesion',
      component: () => import('./modulos/core/paginas/IniciarSesion.vue'),
      meta: { publica: true, titulo: VENTANAS_CORE.iniciarSesion.titulo },
    },
    {
      path: '/cambiar-contrasena',
      name: RUTA_DE_CONTRASENA,
      component: () => import('./modulos/core/paginas/ContrasenaObligatoria.vue'),
      meta: { requiereEmpresa: false, titulo: VENTANAS_CORE.cambiarContrasena.titulo },
    },
    {
      path: '/',
      component: DisenoPrincipal,
      children: [
        ...modulosCliente.flatMap((m) => m.rutas),
        {
          path: '/elegir-empresa',
          name: 'elegir-empresa',
          component: () => import('./modulos/core/paginas/SeleccionarEmpresa.vue'),
          meta: { requiereEmpresa: false, titulo: VENTANAS_CORE.elegirEmpresa.titulo },
        },
        {
          path: '/sin-permiso',
          name: 'sin-permiso',
          component: () => import('./modulos/core/paginas/SinPermiso.vue'),
          meta: { requiereEmpresa: false, titulo: VENTANAS_CORE.sinPermiso.titulo },
        },
      ],
    },
    { path: '/:ruta(.*)*', redirect: '/' },
  ],
});

const clavesDeModulos = new Set(modulosCliente.map((m) => m.clave));

enrutador.beforeEach(async (destino) => {
  const sesion = usarSesion();
  if (!sesion.cargada) await sesion.cargar();
  if (destino.name === 'iniciar-sesion' && !sesion.autenticado) quitarBloqueo(almacenDeBloqueo());
  const acceso = resolverAcceso(destino, sesion, clavesDeModulos);
  // El cambio obligatorio va antes que cualquier otro desvío, también el del mostrador bloqueado.
  if (acceso !== true || destino.name === RUTA_DE_CONTRASENA) return acceso;
  const desvio = desvioPorBloqueo(almacenDeBloqueo(), sesion.usuario?.id, {
    destino: destino.name,
    mostradorAccesible:
      resolverAcceso(
        { ...enrutador.resolve({ name: RUTA_DEL_MOSTRADOR }), name: RUTA_DEL_MOSTRADOR },
        sesion,
        clavesDeModulos,
      ) === true,
  });
  return desvio ? { name: desvio } : acceso;
});

enrutador.afterEach((destino) => {
  const nombre = usarApariencia().nombreAplicacion;
  document.title = destino.meta.titulo ? `${destino.meta.titulo} · ${nombre}` : nombre;
});

clienteHttp.alPerderLaSesion(() => {
  const sesion = usarSesion();
  if (!sesion.autenticado) return;
  quitarBloqueo(almacenDeBloqueo());
  // Antes de limpiar: al quedarse sin sesión, la pantalla se vuelve a montar.
  const volver = enrutador.currentRoute.value.fullPath;
  motivoDeSalida.anotar(SESION_VENCIDA);
  sesion.limpiar();
  void enrutador.push({ name: 'iniciar-sesion', query: { volver } });
});
