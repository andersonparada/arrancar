/*
 * Suma DESFASE_DEL_RELOJ segundos a la hora del reloj real de un proceso (se carga con LD_PRELOAD). Los relojes
 * monótonos, las esperas y los temporizadores no se tocan: con libfaketime, PostgreSQL dejaba de cortar por
 * `statement_timeout` y `lock_timeout` mientras esperaba, y las pruebas de candados quedaban colgadas.
 *
 * Se compila sin biblioteca de C propia (`-nostdlib`), así el mismo archivo sirve al Node de la máquina (glibc) y al
 * PostgreSQL de Alpine (musl): lo que usa lo resuelve el proceso que lo carga.
 */
#define _GNU_SOURCE
#include <dlfcn.h>
#include <stdlib.h>
#include <sys/time.h>
#include <time.h>

typedef int (*LectorDeReloj)(clockid_t, struct timespec *);

static LectorDeReloj reloj_real;
static long long desfase;

__attribute__((constructor)) static void preparar(void) {
  const char *texto = getenv("DESFASE_DEL_RELOJ");
  desfase = texto ? atoll(texto) : 0;
  reloj_real = (LectorDeReloj)dlsym(RTLD_NEXT, "clock_gettime");
}

int clock_gettime(clockid_t reloj, struct timespec *ahora) {
  if (!reloj_real) preparar();
  int resultado = reloj_real(reloj, ahora);
  if (resultado == 0 && (reloj == CLOCK_REALTIME || reloj == CLOCK_REALTIME_COARSE)) ahora->tv_sec += desfase;
  return resultado;
}

int gettimeofday(struct timeval *restrict ahora, void *restrict zona) {
  struct timespec exacta;
  (void)zona;
  if (clock_gettime(CLOCK_REALTIME, &exacta) != 0) return -1;
  ahora->tv_sec = exacta.tv_sec;
  ahora->tv_usec = exacta.tv_nsec / 1000;
  return 0;
}

time_t time(time_t *salida) {
  struct timespec exacta;
  if (clock_gettime(CLOCK_REALTIME, &exacta) != 0) return (time_t)-1;
  if (salida) *salida = exacta.tv_sec;
  return exacta.tv_sec;
}
