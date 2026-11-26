import { bootstrapApplication } from '@angular/platform-browser';
import { createAppConfig } from './app/app.config';
import { App } from './app/app';
import { getRuntimeConfig, loadRuntimeConfig } from './shared/config/runtime-config';

loadRuntimeConfig()
  .then(() => bootstrapApplication(App, createAppConfig(getRuntimeConfig().primeUiLicense)))
  .catch((err) => console.error(err));
