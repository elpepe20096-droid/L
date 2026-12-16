#!/bin/sh
# Watchdog simple de L (Mac/Linux): si L se cae, lo levanta de nuevo.
# Si Felipe lo apaga con !apagar (salida limpia), se queda apagado.
cd "$(dirname "$0")"
while true; do
  node src/index.js
  codigo=$?
  if [ "$codigo" -eq 0 ]; then
    echo "L se apagó limpio (orden del dueño). No lo revivo."
    break
  fi
  echo "L se cayó (código $codigo). Lo levanto en 5 segundos..."
  sleep 5
done
