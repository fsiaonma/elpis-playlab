import { Module } from '@nestjs/common';
import { LabController } from './lab.controller';
import { LabManageController } from './lab.manage.controller';
import { LabRepository } from './lab.repository';
import { LabEvalService } from './lab.eval';
import { LabOrchestratorService } from './lab.orchestrator';
import { LabGenerativeService } from './lab.generative';

@Module({
  controllers: [LabController, LabManageController],
  providers: [LabRepository, LabEvalService, LabGenerativeService, LabOrchestratorService],
  exports: [LabRepository, LabEvalService, LabOrchestratorService],
})
export class LabModule {}
