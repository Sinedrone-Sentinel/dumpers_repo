/**
 * Blueprint reward pools that are not linked via contractgenerator BlueprintRewards.
 * Parsed from contract scenarios or bridged to generator groups at build time.
 */

/** Blueprint internal names excluded from mission tracking (non-craft mission props). */
export const BLUEPRINT_MISSION_TRACKING_EXCLUSIONS = [
  'carryable_2h_fl_missionitem_microsatellite_a',
  /** 4.10 mining gear — mirrors REWARD_POOL_TRACKING_EXCLUSIONS below. */
  'cargo_shipmining_pod_prospector',
  'mining_modules_active_stampede',
  'mining_modules_passive_torrent_mk3',
  /** 4.10.1 emptied Orison Relief scenario blueprintPool arrays; pool records remain. */
  'behr_pistol_ballistic_01_mr01',
  'behr_rifle_ballistic_01_mr01',
  'klwe_smg_energy_01_mr01',
  'cds_undersuit_01_02_02',
  'cds_combat_light_arms_02_02_01',
  'cds_combat_light_core_02_02_01',
  'cds_combat_light_helmet_02_02_01',
  'cds_combat_light_legs_02_02_01',
  'cds_combat_medium_arms_01_02_01',
  'cds_combat_medium_core_01_02_01',
  'cds_combat_medium_helmet_01_02_01',
  'cds_combat_medium_legs_01_02_01',
  'cds_combat_heavy_arms_01_02_02',
  'cds_combat_heavy_core_01_02_02',
  'cds_combat_heavy_helmet_01_02_02',
  'cds_combat_heavy_legs_01_02_02',
  /** 5.0 Nyx board pools with no contract link; P4-AR rifle/mag are also starter BPs. */
  'behr_rifle_ballistic_01_mag',
  'behr_rifle_ballistic_01',
  /** 5.0 Wikelo collector materials with pool records but no contract or trade. */
  'carryable_2h_cy_collectormaterial_004',
  'carryable_2h_cy_collectormaterial_005',
  'carryable_2h_cy_collectormaterial_007',
  'carryable_2h_cy_collectormaterial_008',
]

/** Reward pool keys excluded from mission tracking (mirrors exclusions above). */
export const REWARD_POOL_TRACKING_EXCLUSIONS = [
  'carryable_2h_fl_missionitem_microsatellite_a',
  /** Parent catalog pools; contracts link battaglia_rpt0/1/2 instead. */
  'battaglia',
  'battagliaexclusive',
  /** CIG typo duplicate of bp_reward_cds_combat_medium_helmet_01_02_01. */
  'bp_reward_ds_combat_medium_helmet_01_02_01',
  /**
   * 4.10 mining gear: pool record + craft BP + SCItem all shipped, but no
   * contractgenerator links them yet. Unlike the entries above these are not
   * structurally untrackable — re-check each patch and drop from this list once
   * CIG wires a contract.
   */
  'cargo_shipmining_pod_prospector',
  'mining_modules_active_stampede',
  'mining_modules_passive_torrent_mk3',
  /**
   * 4.10.1: Orison Relief scenario tiers still exist but blueprintPool is empty.
   * Pool JSON remains; no contract links. Re-check if CIG restores the track.
   */
  'bp_reward_behr_pistol_ballistic_01_mr01',
  'bp_reward_behr_rifle_ballistic_01_mr01',
  'bp_reward_klwe_smg_energy_01_mr01',
  'bp_reward_cds_undersuit_01_02_02',
  'bp_reward_cds_combat_light_arms_02_02_01',
  'bp_reward_cds_combat_light_core_02_02_01',
  'bp_reward_cds_combat_light_helmet_02_02_01',
  'bp_reward_cds_combat_light_legs_02_02_01',
  'bp_reward_cds_combat_medium_arms_01_02_01',
  'bp_reward_cds_combat_medium_core_01_02_01',
  'bp_reward_cds_combat_medium_helmet_01_02_01',
  'bp_reward_cds_combat_medium_legs_01_02_01',
  'bp_reward_cds_combat_heavy_arms_01_02_02',
  'bp_reward_cds_combat_heavy_core_01_02_02',
  'bp_reward_cds_combat_heavy_helmet_01_02_02',
  'bp_reward_cds_combat_heavy_legs_01_02_02',
  /**
   * 5.0: Nyx mission-board pools for starter P4-AR rifle/mag exist, but no
   * contractgenerator links them. Re-check next patch.
   */
  'nyx_missionboard_04',
  'nyx_missionboard_06',
  /**
   * 5.0: Wikelo collector material BP pools 004/005/007/008 shipped with no
   * contract or trade link. 001/002/003/006 stay tracked.
   */
  'bp_reward_collectormaterial_004',
  'bp_reward_collectormaterial_005',
  'bp_reward_collectormaterial_007',
  'bp_reward_collectormaterial_008',
]

/** Red Wind pool exists in game data but has no BlueprintRewards on hauling contracts. */
export const REDWIND_BRIDGE = {
  poolKey: 'redwind',
  generatorSubpath: 'contracts/contractgenerator/interstellartransport_guild/redwind',
  /** One synthetic contract per generator file (Hauling, Recover Cargo, Recover Item). */
  oneContractPerGeneratorFile: true,
}

/** Scenario progress files with tiered blueprintPool arrays (XenoThreat Clear Air). */
export const SCENARIO_PROGRESS_PATHS = ['contracts/contractscenarios']
