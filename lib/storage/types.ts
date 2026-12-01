export const STORAGE_ENGINE_VERSION="storage-energy-1.0.0";
export type StorageInputs={
 mode:"manual"|"automatic";loadKW:number;targetHours:number;capacityKWh:number;quantity:number;
 initialSoc:number;reserveSoc:number;maxDod:number;capacityFactor:number;
 dischargeEfficiency:number;inverterEfficiency:number;auxiliaryDCWatts:number;
 simultaneousKW:number|null;startupKW:number|null;startupSeconds:number|null;
 inverterContinuousKW:number|null;bankDischargeKW:number|null;inverterPeakKW:number|null;inverterPeakSeconds:number|null;
 backupConfirmed:"unknown"|"yes"|"no";
};
export type StorageFinding={severity:"info"|"warning"|"blocking";code:string;message:string};
export type StorageResult={
 engineVersion:string;quantity:number;nominalKWh:number;effectiveKWh:number;minimumSoc:number;
 usableDCKWh:number;availableACKWh:number;loadDeliverableKWh:number;autonomyHours:number;
 requiredNominalKWh:number|null;minimumUnitsByEnergy:number|null;additionalUnits:number|null;
 targetLoadKWh:number;energyCoverage:number;energyShortfallKWh:number;knownAvailableACKW:number|null;
 auxiliaryDCKWh:number;dischargeLossKWh:number;inverterLossKWh:number;balanceResidualKWh:number;
 meetsEnergyTarget:boolean;knownPowerBlocked:boolean;compatibility:"not_verified";
 curve:{hour:number;soc:number;deliveredLoadKWh:number}[];findings:StorageFinding[];assumptions:string[];
};
export type StorageForm={
 title:string;label:string;batteryName:string;mode:"manual"|"automatic";loadValue:string;loadUnit:"W"|"kW";
 targetHours:string;capacityKWh:string;quantity:string;initialSoc:string;reserveSoc:string;maxDod:string;
 capacityFactor:string;dischargeEfficiency:string;inverterEfficiency:string;auxiliaryDCWatts:string;
 simultaneousKW:string;startupKW:string;startupSeconds:string;inverterContinuousKW:string;
 bankDischargeKW:string;inverterPeakKW:string;inverterPeakSeconds:string;backupConfirmed:"unknown"|"yes"|"no";
};
export const defaultStorageForm:StorageForm={title:"Estudio de autonomía",label:"Configuración inicial",batteryName:"",mode:"manual",loadValue:"800",loadUnit:"W",targetHours:"8",capacityKWh:"5.12",quantity:"2",initialSoc:"100",reserveSoc:"20",maxDod:"80",capacityFactor:"100",dischargeEfficiency:"96",inverterEfficiency:"93.75",auxiliaryDCWatts:"0",simultaneousKW:"",startupKW:"",startupSeconds:"",inverterContinuousKW:"",bankDischargeKW:"",inverterPeakKW:"",inverterPeakSeconds:"",backupConfirmed:"unknown"};
export type StorageDraft={schemaVersion:1;form:StorageForm;step:number;projectId:string|null;projectName:string|null};
export type StorageRun={id:string;scenarioRevision:number;createdAt:string;form:StorageForm;inputs:StorageInputs;result:StorageResult};
export type StorageScenario={studyId:string;id:string;revision:number;draft:StorageDraft;updatedAt:string;run:StorageRun|null};
