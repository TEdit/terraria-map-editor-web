import React, { useState, useEffect } from "react";
import { connect } from "react-redux";
import { stateChange } from "../../../state/state.js"

import OptionbarInput from "../../inputs/input.jsx";
import OptionbarInputSlider from "../../inputs/input-slider.jsx";
import OptionbarInputSelect from "../../inputs/input-select.jsx";
import OptionbarInputCheckbox from "../../inputs/input-checkbox.jsx";
import OptionbarInputLocation from "../../inputs/input-location.jsx";
import "../../styles/sidebar/views/general.css";

import LAYERS from "../../../utils/dbs/LAYERS.js";
import { sharedRestrainedRangeChange } from "../../../utils/number.js";

// .NET DateTime.ToBinary() stores ticks (100ns since 0001-01-01) as a little-endian Int64
// with the top 2 bits encoding DateTimeKind. Mask those off and convert to JS Date.
function dotNetTicksToDate(bytes) {
   const view = new DataView(bytes.buffer, bytes.byteOffset, 8);
   const lo = view.getUint32(0, true);
   const hi = view.getUint32(4, true) & 0x3FFFFFFF; // mask off DateTimeKind bits
   // ticks as BigInt, then convert to ms since Unix epoch
   const ticks = BigInt(hi) * 0x100000000n + BigInt(lo);
   const unixMs = Number(ticks / 10000n) - 62135596800000; // .NET epoch to Unix epoch offset
   const date = new Date(unixMs);
   return isNaN(date.getTime()) ? "N/A" : date.toLocaleString();
}

function SidebarCategoryGeneral({ stateChange, fileFormatHeader, header, unsafeOnlyTiles, creativePowers, mobile }) {
   const version = fileFormatHeader.version;

   const setHeaderKey = (key, value, index) => {
      if (key == "worldSurface") {
         const values = sharedRestrainedRangeChange(value, 0, 0, header.maxTilesY, header.worldSurface, header.rockLayer);
         stateChange(["canvas", "worldObject", "header", "worldSurface"], values[0]);
         stateChange(["canvas", "worldObject", "header", "rockLayer"], values[1]);
         return;
      }

      if (key == "rockLayer") {
         const values = sharedRestrainedRangeChange(value, 1, 0, header.maxTilesY, header.worldSurface, header.rockLayer);
         stateChange(["canvas", "worldObject", "header", "worldSurface"], values[0]);
         stateChange(["canvas", "worldObject", "header", "rockLayer"], values[1]);
         return;
      }

      if (key == "treeX") {
         stateChange(["canvas", "worldObject", "header", "treeX"], sharedRestrainedRangeChange(value, index, 0, header.maxTilesX, ...header.treeX));
         return;
      }

      if (key == "caveBackX") {
         stateChange(["canvas", "worldObject", "header", "caveBackX"], sharedRestrainedRangeChange(value, index, 0, header.maxTilesX, ...header.caveBackX));
         return;
      }

      if (index)
         stateChange(["canvas", "worldObject", "header", key, index], value);
      else
         stateChange(["canvas", "worldObject", "header", key], value);
   }

   const setLocationKey = (key, x, y) => {

   }

   if (unsafeOnlyTiles || header.length < 10)
      return (
         <div className="sidebar-view-general--disabled">
            <div style={{fontSize: "5rem"}}>:(</div>
            <br/>
            <div style={{lineHeight: "2rem"}}>
               No data are retrieved from the map file when only tiles loading is activated. Sorry
            </div>
         </div>
      )

   return (
      <div className="sidebar-view-general">
         <span>World name</span>
         <OptionbarInput value={header.mapName} onChange={(value) => {setHeaderKey("mapName", value)}} />
         <span>World ID</span>
         <div className="sidebar-view-general-row-value">{header.worldId}</div>
         <span style={{flexBasis:"25%"}}>World GUID</span>
         <div style={{flexBasis:"75%"}}className="sidebar-view-general-row-value">{header.guidString}</div>
         {
            version >= 179 &&
            <>
               <span>Generator Version</span>
               <div className="sidebar-view-general-row-value">{header.worldGeneratorVersion}</div>
            </>
         }
         {
            version >= 141 &&
            <>
               <span>Creation Time</span>
               <div className="sidebar-view-general-row-value">{header.creationTime ? dotNetTicksToDate(header.creationTime) : "N/A"}</div>
            </>
         }
         <span>Seed</span>
         <div className="sidebar-view-general-row-value">{header.seedText}</div>
         <span>Revision</span>
         <div className="sidebar-view-general-row-value">{fileFormatHeader.revision}</div>
         <span>World size in block</span>
         <div className="sidebar-view-general-row-value">{`${header.maxTilesX} x ${header.maxTilesY}`}</div>
         <span>World size in pixels</span>
         <div className="sidebar-view-general-row-value">{`${header.rightWorld} x ${header.bottomWorld}`}</div>
         <span>Spawn point</span>
         <div className="sidebar-view-general-row-spanner">
            x:
            <OptionbarInput value={header.spawnTileX} onChange={(value) => {setHeaderKey("spawnTileX", value)}} int min={0} max={header.maxTilesX}/>
            y:
            <OptionbarInput value={header.spawnTileY} onChange={(value) => {setHeaderKey("spawnTileY", value)}} int min={0} max={header.maxTilesY}/>
            {
               !mobile &&
               <OptionbarInputLocation icon worldPoint="Spawn point"/>
            }
         </div>
         <span>Dungeon point</span>
         <div className="sidebar-view-general-row-spanner">
            x:
            <OptionbarInput value={header.dungeonX} onChange={(value) => {setHeaderKey("dungeonX", value)}} int min={0} max={header.maxTilesX}/>
            y:
            <OptionbarInput value={header.dungeonY} onChange={(value) => {setHeaderKey("dungeonY", value)}} int min={0} max={header.maxTilesY}/>
            {
               !mobile &&
               <OptionbarInputLocation icon worldPoint="Dungeon point"/>
            }
         </div>
         <span>Cavern level</span>
         <div className="sidebar-view-general-row-spanner">
            <OptionbarInputSlider value={header.worldSurface} onChange={(value) => {setHeaderKey("worldSurface", value)}} min={0} max={header.maxTilesY} input inputWidth="6ch"/>
            {
               !mobile &&
               <OptionbarInputLocation icon locationName="Cavern level" onLocation={(x,y) => {setHeaderKey("worldSurface", y)}}/>
            }
         </div>
         <span>Underground level</span>
         <div className="sidebar-view-general-row-spanner">
            <OptionbarInputSlider value={header.rockLayer} onChange={(value) => {setHeaderKey("rockLayer", value)}} min={0} max={header.maxTilesY} input inputWidth="6ch"/>
            {
               !mobile &&
               <OptionbarInputLocation icon locationName="Underground level" onLocation={(x,y) => {setHeaderKey("rockLayer", y)}}/>
            }
         </div>

         <div className="sidebar-view-general-row-divider"><span>Events</span></div>

         <span>Blood moon</span>
         <OptionbarInputCheckbox value={header.tempBloodMoon} onChange={(value) => {setHeaderKey("tempBloodMoon", value)}} />
         <span>Eclipse</span>
         <OptionbarInputCheckbox value={header.tempEclipse} onChange={(value) => {setHeaderKey("tempEclipse", value)}} />
         <span>Spawn meteor</span>
         <OptionbarInputCheckbox value={header.spawnMeteor} onChange={(value) => {setHeaderKey("spawnMeteor", value)}} />
         <span>Invasion</span>
         <OptionbarInputSelect value={header.invasionType} options={[["None", 0], ["Goblin invasion", 1], ["Frost legion", 2], ["Pirate invasion", 3], ["Martian madness", 4]]} onChange={(value) => {setHeaderKey("invasionType", value)}}/>
         <span>Invasion X</span>
         <OptionbarInputSlider value={header.invasionX} onChange={(value) => {setHeaderKey("invasionX", value)}} min={0} max={header.maxTilesX} input inputWidth="6ch"/>
         <span>Invasion Delay</span>
         <OptionbarInputSlider value={header.invasionDelay} onChange={(value) => {setHeaderKey("invasionDelay", value)}} min={0} max={2147483647} input inputWidth="10ch"/>
         {
            version >= 178 &&
            <>
               <span>Old One's Army T1 downed</span>
               <OptionbarInputCheckbox value={header.DD2Event_DownedInvasionT1} onChange={(value) => {setHeaderKey("DD2Event_DownedInvasionT1", value)}} />
               <span>Old One's Army T2 downed</span>
               <OptionbarInputCheckbox value={header.DD2Event_DownedInvasionT2} onChange={(value) => {setHeaderKey("DD2Event_DownedInvasionT2", value)}} />
               <span>Old One's Army T3 downed</span>
               <OptionbarInputCheckbox value={header.DD2Event_DownedInvasionT3} onChange={(value) => {setHeaderKey("DD2Event_DownedInvasionT3", value)}} />
            </>
         }
         {
            version >= 257 &&
            <>
               <span>Party of Doom active</span>
               <OptionbarInputCheckbox value={header.partyOfDoom} onChange={(value) => {setHeaderKey("partyOfDoom", value)}} />
            </>
         }
         {
            version >= 107 &&
            <>
               <span>Invasion size</span>
               <div className="sidebar-view-general-row-spanner">
                  <OptionbarInputSlider value={header.invasionSizeStart} onChange={(value) => {setHeaderKey("invasionSizeStart", value)}} min={0} max={10400} input inputWidth="7ch"/>
                  = 100%
               </div>
               <span>Invasion progress</span>
               <div className="sidebar-view-general-row-spanner">
                  0%
                  <OptionbarInputSlider value={header.invasionSize} onChange={(value) => {setHeaderKey("invasionSize", value)}} min={0} max={header.invasionSizeStart}/>
                  100%
               </div>
            </>
         }
         {
            version >= 118 &&
            <>
               <span>Slime rain time</span>
               <OptionbarInputSlider value={header.slimeRainTime} onChange={(value) => {setHeaderKey("slimeRainTime", value)}} min={-604800} max={54000} input inputWidth="9ch"/>
            </>
         }
         {
            version >= 108 &&
            <>
               <span>Cultists cooldown</span>
               <OptionbarInputSlider value={header.tempCultistDelay} onChange={(value) => {setHeaderKey("tempCultistDelay", value)}} min={0} max={86400} input inputWidth="7ch"/>
            </>
         }
         {
            version >= 170 &&
            <>
               <span>Party manual</span>
               <OptionbarInputCheckbox value={header.tempPartyManual} onChange={(value) => {setHeaderKey("tempPartyManual", value)}} />
               <span>Party genuine</span>
               <OptionbarInputCheckbox value={header.tempPartyGenuine} onChange={(value) => {setHeaderKey("tempPartyGenuine", value)}} />
               <span>Party cooldown</span>
               <OptionbarInputSlider value={header.tempPartyCooldown} onChange={(value) => {setHeaderKey("tempPartyCooldown", value)}} min={0} max={2147483647} input inputWidth="10ch"/>
            </>
         }
         {
            version >= 207 &&
            <>
               <span>Lantern night cooldown</span>
               <OptionbarInputSlider value={header.lanternNightCooldown} onChange={(value) => {setHeaderKey("lanternNightCooldown", value)}} min={0} max={11} input inputWidth="7ch"/>
               <span>Lantern night started by world</span>
               <OptionbarInputCheckbox value={header.lanternNightGenuine} onChange={(value) => {setHeaderKey("lanternNightGenuine", value)}} />
               <span>Lantern night started by player</span>
               <OptionbarInputCheckbox value={header.lanternNightManual} onChange={(value) => {setHeaderKey("lanternNightManual", value)}} />
               <span>Next night will be latern night</span>
               <OptionbarInputCheckbox value={header.lanternNightNextNightIsGenuine} onChange={(value) => {setHeaderKey("lanternNightNextNightIsGenuine", value)}} />
            </>
         }
         {
            version >= 212 &&
            <>
               <span>Force Halloween invasion</span>
               <OptionbarInputCheckbox value={header.forceHalloweenForToday} onChange={(value) => {setHeaderKey("forceHalloweenForToday", value)}} />
               <span>Force Christmas invasion</span>
               <OptionbarInputCheckbox value={header.forceXMasForToday} onChange={(value) => {setHeaderKey("forceXMasForToday", value)}} />
            </>
         }

         {
            creativePowers &&
            <>
               <div className="sidebar-view-general-row-divider"><span>Creative Powers</span></div>

               <span>Time freeze</span>
               <OptionbarInputCheckbox value={creativePowers.freezeTime} onChange={(value) => {stateChange(["canvas", "worldObject", "creativePowers", "freezeTime"], value)}} />
               <span>Time speed</span>
               <div className="sidebar-view-general-row-spanner">
                  1x
                  <OptionbarInputSlider value={creativePowers.modifyTimeRate} onChange={(value) => {stateChange(["canvas", "worldObject", "creativePowers", "modifyTimeRate"], value)}} min={0} max={1} float />
                  24x
               </div>
               <span>Rain change</span>
               <OptionbarInputCheckbox value={!creativePowers.freezeRainPower} onChange={(value) => {stateChange(["canvas", "worldObject", "creativePowers", "freezeRainPower"], !value)}} />
               <span>Wind change</span>
               <OptionbarInputCheckbox value={!creativePowers.freezeWindDirectionAndStrength} onChange={(value) => {stateChange(["canvas", "worldObject", "creativePowers", "freezeWindDirectionAndStrength"], !value)}} />
               <span>Corruption spread</span>
               <OptionbarInputCheckbox value={!creativePowers.stopBiomeSpreadPower} onChange={(value) => {stateChange(["canvas", "worldObject", "creativePowers", "stopBiomeSpreadPower"], !value)}} />
               <span>Enemy Difficulty</span>
               <div className="sidebar-view-general-row-spanner">
                  0.5x
                  <OptionbarInputSlider value={creativePowers.difficultySliderPower} onChange={(value) => {stateChange(["canvas", "worldObject", "creativePowers", "difficultySliderPower"], value)}} min={0} max={1} float />
                  3x
               </div>
            </>
         }

         <div className="sidebar-view-general-row-divider"><span>Flags</span></div>
         {
            version >= 225 ?
               <>
                  <span>Game mode</span>
                  <OptionbarInputSelect value={header.gameMode} options={[["Normal", 0], ["Expert", 1], ["Master", 2], ["Journey/Creative", 3]]} onChange={(value) => {setHeaderKey("gameMode", value)}}/>
                  <span>Drunk world (seed)</span>
                  <OptionbarInputCheckbox value={header.drunkWorld} onChange={(value) => {setHeaderKey("drunkWorld", value)}} />
                  {
                     version >= 227 &&
                     <>
                        <span>For the worthy world (seed)</span>
                        <OptionbarInputCheckbox value={header.getGoodWorld} onChange={(value) => {setHeaderKey("getGoodWorld", value)}} />
                     </>
                  }
                  {
                     version >= 238 &&
                     <>
                        <span>Celebration world (seed)</span>
                        <OptionbarInputCheckbox value={header.getTenthAnniversaryWorld} onChange={(value) => {setHeaderKey("getTenthAnniversaryWorld", value)}} />
                     </>
                  }
                  {
                     version >= 239 &&
                     <>
                        <span>Don't Starve world (seed)</span>
                        <OptionbarInputCheckbox value={header.dontStarveWorld} onChange={(value) => {setHeaderKey("dontStarveWorld", value)}} />
                     </>
                  }
                  {
                     version >= 241 &&
                     <>
                        <span>Not the Bees world (seed)</span>
                        <OptionbarInputCheckbox value={header.notTheBeesWorld} onChange={(value) => {setHeaderKey("notTheBeesWorld", value)}} />
                     </>
                  }
                  {
                     version >= 249 &&
                     <>
                        <span>Remix world (seed)</span>
                        <OptionbarInputCheckbox value={header.remixWorld} onChange={(value) => {setHeaderKey("remixWorld", value)}} />
                     </>
                  }
                  {
                     version >= 266 &&
                     <>
                        <span>No Traps world (seed)</span>
                        <OptionbarInputCheckbox value={header.noTrapsWorld} onChange={(value) => {setHeaderKey("noTrapsWorld", value)}} />
                     </>
                  }
                  {
                     version >= 267 &&
                     <>
                        <span>Zenith world (seed)</span>
                        <OptionbarInputCheckbox value={header.zenithWorld} onChange={(value) => {setHeaderKey("zenithWorld", value)}} />
                     </>
                  }
                  {
                     version >= 323 &&
                     <>
                        <span>More Lightning</span>
                        <OptionbarInputCheckbox value={header.moreLightningSeed} onChange={(value) => {setHeaderKey("moreLightningSeed", value)}} />
                        <span>No Lightning</span>
                        <OptionbarInputCheckbox value={header.noLightningSeed} onChange={(value) => {setHeaderKey("noLightningSeed", value)}} />
                     </>
                  }
                  {
                     version >= 328 &&
                     <>
                        <span>No Spiders</span>
                        <OptionbarInputCheckbox value={header.noSpidersSeed} onChange={(value) => {setHeaderKey("noSpidersSeed", value)}} />
                     </>
                  }
               </>
            :
               <>
                  <span>Expert mode</span>
                  <OptionbarInputCheckbox value={header.expertMode} onChange={(value) => {setHeaderKey("expertMode", value)}} />
               </>
         }
         <span>Crimson world</span>
         <OptionbarInputCheckbox value={header.crimson} onChange={(value) => {setHeaderKey("crimson", value)}} />
         <span>Hard mode</span>
         <OptionbarInputCheckbox value={header.hardMode} onChange={(value) => {setHeaderKey("hardMode", value)}} />
         {
            version >= 225 &&
            <>
               <span>Ore 1</span>
               <OptionbarInputSelect value={header.savedOreTierCopper} options={[["Not yet set", -1], ["Copper ore", 7], ["Tin ore", 166]]} onChange={(value) => {setHeaderKey("savedOreTierCopper", value)}}/>
               <span>Ore 2</span>
               <OptionbarInputSelect value={header.savedOreTierIron} options={[["Not yet set", -1], ["Iron ore", 6], ["Lead ore", 167]]} onChange={(value) => {setHeaderKey("savedOreTierIron", value)}}/>
               <span>Ore 3</span>
               <OptionbarInputSelect value={header.savedOreTierSilver} options={[["Not yet set", -1], ["Silver ore", 9], ["Tungsten ore", 168]]} onChange={(value) => {setHeaderKey("savedOreTierSilver", value)}}/>
               <span>Ore 4</span>
               <OptionbarInputSelect value={header.savedOreTierGold} options={[["Not yet set", -1], ["Gold ore", 8], ["Platinum ore", 169]]} onChange={(value) => {setHeaderKey("savedOreTierGold", value)}}/>
            </>
         }
         <span>Hardmode ore 1</span>
         <OptionbarInputSelect value={header.oreTier1} options={[["Not yet set", -1], ["Cobalt ore", 107], ["Palladium ore", 221]]} onChange={(value) => {setHeaderKey("oreTier1", value)}}/>
         <span>Hardmode ore 2</span>
         <OptionbarInputSelect value={header.oreTier2} options={[["Not yet set", -1], ["Mythril ore", 108], ["Orichalcum ore", 222]]} onChange={(value) => {setHeaderKey("oreTier2", value)}}/>
         <span>Hardmode ore 3</span>
         <OptionbarInputSelect value={header.oreTier3} options={[["Not yet set", -1], ["Adamantite ore", 111], ["Titanium ore", 223]]} onChange={(value) => {setHeaderKey("oreTier3", value)}}/>
         <span>Shadow orb already smashed</span>
         <OptionbarInputCheckbox value={header.shadowOrbSmashed} onChange={(value) => {setHeaderKey("shadowOrbSmashed", value)}} />
         <span>Shadow orbs smashed</span>
         <div className="sidebar-view-general-row-spanner">
            <OptionbarInputSlider value={header.shadowOrbCount} onChange={(value) => {setHeaderKey("shadowOrbCount", value)}} min={0} max={3} input inputWidth="3ch"/>
            <span>/ 3</span>
         </div>
         <span>Altars smashed</span>
         <OptionbarInput value={header.altarCount} onChange={(value) => {setHeaderKey("altarCount", value)}} int min={0} max={2147483647} width="12ch"/>
         <span>Active angler quest</span>
         <OptionbarInputSelect value={header.anglerQuest} options={[
                  ["Batfish", 0],
                  ["Bumblebee Tuna", 1],
                  ["Catfish", 2],
                  ["Cloudfish", 3],
                  ["Cursedfish", 4],
                  ["Dirtfish", 5],
                  ["Dynamite Fish", 6],
                  ["Eater of Plankton", 7],
                  ["Fallen Starfish", 8],
                  ["The Fish of Cthulhu", 9],
                  ["Fishotron", 10],
                  ["Harpyfish", 11],
                  ["Hungerfish", 12],
                  ["Ichorfish", 13],
                  ["Jewelfish", 14],
                  ["Mirage Fish", 15],
                  ["Mutant Flinxfin", 16],
                  ["Pengfish", 17],
                  ["Pixiefish", 18],
                  ["Spiderfish", 19],
                  ["Tundra Trout", 20],
                  ["Unicorn Fish", 21],
                  ["Guide Voodoo Fish", 22],
                  ["Wyverntail", 23],
                  ["Zombie Fish", 24],
                  ["Amanitia Fungifin", 25],
                  ["Angelfish", 26],
                  ["Bloody Manowar", 27],
                  ["Bonefish", 28],
                  ["Bunnyfish", 29],
                  ["Cap'n Tunabeard", 30],
                  ["Clownfish", 31],
                  ["Demonic Hellfish", 32],
                  ["Derpfish", 33],
                  ["Fishron", 34],
                  ["Infected Scabbardfish", 35],
                  ["Mudfish", 36],
                  ["Slimefish", 37],
                  ["Tropical Barracuda", 38],
                  ["Scarab Fish", 39],
                  ["Scorpio Fish", 40]
               ]} onChange={(value) => {setHeaderKey("anglerQuest", value)}}/>
         <span>Sundial used</span>
         <OptionbarInputCheckbox value={header.fastForwardTime} onChange={(value) => {setHeaderKey("fastForwardTime", value)}} />
         <span>Sundial cooldown</span>
         <OptionbarInputSlider value={header.sundialCooldown} onChange={(value) => {setHeaderKey("sundialCooldown", value)}} min={0} max={128} input inputWidth="5ch"/>
         {
            version >= 264 &&
            <>
               <span>Fast forward time to dusk</span>
               <OptionbarInputCheckbox value={header.fastForwardTimeToDusk} onChange={(value) => {setHeaderKey("fastForwardTimeToDusk", value)}} />
               <span>Moondial cooldown</span>
               <OptionbarInputSlider value={header.moondialCooldown} onChange={(value) => {setHeaderKey("moondialCooldown", value)}} min={0} max={128} input inputWidth="5ch"/>
            </>
         }
         {
            version >= 225 &&
            <>
               <span>Combat book used</span>
               <OptionbarInputCheckbox value={header.combatBookWasUsed} onChange={(value) => {setHeaderKey("combatBookWasUsed", value)}} />
            </>
         }
         {
            version >= 259 &&
            <>
               <span>Combat book vol. 2 used</span>
               <OptionbarInputCheckbox value={header.combatBookVolumeTwoWasUsed} onChange={(value) => {setHeaderKey("combatBookVolumeTwoWasUsed", value)}} />
            </>
         }
         {
            version >= 260 &&
            <>
               <span>Peddler's satchel used</span>
               <OptionbarInputCheckbox value={header.peddlersSatchelWasUsed} onChange={(value) => {setHeaderKey("peddlersSatchelWasUsed", value)}} />
            </>
         }

         <div className="sidebar-view-general-row-divider"><span>Weather</span></div>

         <span>Day</span>
         <OptionbarInputCheckbox value={header.tempDayTime} onChange={(value) => {setHeaderKey("tempDayTime", value)}} />
         <span>Current time</span>
         <div className="sidebar-view-general-row-spanner">
            {header.tempDayTime ? "sunrise" : "sunset"}
            <OptionbarInputSlider value={header.tempTime} onChange={(value) => {setHeaderKey("tempTime", value)}} min={0} max={54000}/>
            {header.tempDayTime ? "sunset" : "sunrise"}
         </div>
         <span>Moon type</span>
         <OptionbarInputSelect value={header.moonType} options={[
               ["Grey", 0],
               ["Brown", 1],
               ["Ringed", 2],
               ["Blue marble", 3],
               ["White ice", 4],
               ["Green gas", 5],
               ["Pink candy", 6],
               ["Orange Venus", 7],
               ["Triple purple", 8]
            ]} onChange={(value) => {setHeaderKey("moonType", value)}}/>
         <span>Moon phase</span>
         <OptionbarInputSelect value={header.tempMoonPhase} options={[["Full moon", 0], ["Waning gibbous", 1], ["Third quarter", 2], ["Waning crescent", 3], ["New moon", 4], ["Waxing crescent", 5], ["First quarter", 6], ["Waxing gibbous", 7]]} onChange={(value) => {setHeaderKey("tempMoonPhase", value)}}/>
         <span>Raining</span>
         <OptionbarInputCheckbox value={header.tempRaining} onChange={(value) => {setHeaderKey("tempRaining", value)}} />
         <span>Rain time left</span>
         <OptionbarInputSlider value={header.tempRainTime} onChange={(value) => {setHeaderKey("tempRainTime", value)}} min={0} max={147600} input inputWidth="8ch"/>
         <span>Max rain</span>
         <OptionbarInputSlider value={header.tempMaxRain} onChange={(value) => {setHeaderKey("tempMaxRain", value)}} float roundTo={1} min={0} max={0.9} input inputWidth="4ch"/>
         <span>Cloud background active</span>
         <OptionbarInput value={header.cloudBGActive} onChange={(value) => {/*
            //text6 = (((double)maxRaining > 0.6) ? Language.GetTextValue("GameUI.HeavyRain") : (((double)maxRaining >= 0.2) ? Language.GetTextValue("GameUI.Rain") : ((maxRaining > 0f) ? Language.GetTextValue("GameUI.LightRain") : ((cloudBGActive > 0f) ? Language.GetTextValue("GameUI.Overcast") : ((numClouds > 120) ? Language.GetTextValue("GameUI.MostlyCloudy") : ((numClouds > 80) ? Language.GetTextValue("GameUI.Cloudy") : ((numClouds <= 20) ? Language.GetTextValue("GameUI.Clear") : Language.GetTextValue("GameUI.PartlyCloudy"))))))));
            header. = value
         */}} />
         <span>Clouds count</span>
         <OptionbarInputSlider value={header.numClouds} onChange={(value) => {setHeaderKey("numClouds", value)}} min={0} max={200} input inputWidth="5ch"/>
         <span>Wind speed</span>
         <OptionbarInputSlider value={header.windSpeed} onChange={(value) => {setHeaderKey("windSpeed", value)}} float min={-1} max={1} input inputWidth="6ch"/>
         <span>Sandstorm</span>
         <OptionbarInputCheckbox value={header.Temp_Sandstorm_Happening} onChange={(value) => {setHeaderKey("Temp_Sandstorm_Happening", value)}} />
         <span>Sandstorm time left</span>
         <OptionbarInputSlider value={header.Temp_Sandstorm_TimeLeft} onChange={(value) => {setHeaderKey("Temp_Sandstorm_TimeLeft", value)}} min={0} max={86400} input inputWidth="7ch"/>
         <span>Sandstorm severity</span>
         <OptionbarInputSlider value={header.Temp_Sandstorm_Severity} onChange={(value) => {setHeaderKey("Temp_Sandstorm_Severity", value)}} float min={0} max={1} input inputWidth="5ch"/>
         <span>Sandstorm intended severity</span>
         <OptionbarInputSlider value={header.Temp_Sandstorm_IntendedSeverity} onChange={(value) => {setHeaderKey("Temp_Sandstorm_IntendedSeverity", value)}} float min={0} max={1.4} input inputWidth="5ch"/>

         <div className="sidebar-view-general-row-divider"><span>Styles</span></div>

         <span>Trees X 1</span>
         <div className="sidebar-view-general-row-spanner">
            <OptionbarInputSlider value={header.treeX[0]} onChange={(value) => {setHeaderKey("treeX", value, 0)}} min={0} max={header.maxTilesX} input inputWidth="6ch"/>
            {
               !mobile &&
               <OptionbarInputLocation icon locationName="Tree style X 1" onLocation={(x,y) => {setHeaderKey("treeX", x, 0)}}/>
            }
         </div>
         <span>Trees X 2</span>
         <div className="sidebar-view-general-row-spanner">
            <OptionbarInputSlider value={header.treeX[1]} onChange={(value) => {setHeaderKey("treeX", value, 1)}} min={0} max={header.maxTilesX} input inputWidth="6ch"/>
            {
               !mobile &&
               <OptionbarInputLocation icon locationName="Tree style X 2" onLocation={(x,y) => {setHeaderKey("treeX", x, 1)}}/>
            }
         </div>
         <span>Trees X 3</span>
         <div className="sidebar-view-general-row-spanner">
            <OptionbarInputSlider value={header.treeX[2]} onChange={(value) => {setHeaderKey("treeX", value, 2)}} min={0} max={header.maxTilesX} input inputWidth="6ch"/>
            {
               !mobile &&
               <OptionbarInputLocation icon locationName="Tree style X 3" onLocation={(x,y) => {setHeaderKey("treeX", x, 2)}}/>
            }
         </div>
         <span>Trees</span>
         <div className="sidebar-view-general-row-spanner">
            <OptionbarInputSelect value={header.treeStyle[0]} className="sidebar-view-general-input-select" options={[0, 1, 2, 3, 4, 5]} onChange={(value) => {setHeaderKey("treeStyle", value, 0)}}/>
            <OptionbarInputSelect value={header.treeStyle[1]} className="sidebar-view-general-input-select" options={[0, 1, 2, 3, 4, 5]} onChange={(value) => {setHeaderKey("treeStyle", value, 1)}}/>
            <OptionbarInputSelect value={header.treeStyle[2]} className="sidebar-view-general-input-select" options={[0, 1, 2, 3, 4, 5]} onChange={(value) => {setHeaderKey("treeStyle", value, 2)}}/>
            <OptionbarInputSelect value={header.treeStyle[3]} className="sidebar-view-general-input-select" options={[0, 1, 2, 3, 4, 5]} onChange={(value) => {setHeaderKey("treeStyle", value, 3)}}/>
         </div>

         <div className="sidebar-view-general-row-divider"><span>Backgrounds</span></div>

         <span>{version >= 225 ? "Forest 1" : "Forest"}</span>
         <OptionbarInputSelect value={header.setBGTree} options={version >= 225 ? [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 31, 51, 71, 72, 73] : [0, 1, 2, 3, 4, 5, 6, 7, 8, 31, 51, 71, 72, 73]} onChange={(value) => {setHeaderKey("setBGTree", value)}} width="6ch"/>
         {
            version >= 225 &&
            <>
               <span>Forest 2</span>
               <OptionbarInputSelect value={header.setBGTree2} options={[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 31, 51, 71, 72, 73]} onChange={(value) => {setHeaderKey("setBGTree", value)}} width="6ch"/>
               <span>Forest 3</span>
               <OptionbarInputSelect value={header.setBGTree3} options={[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 31, 51, 71, 72, 73]} onChange={(value) => {setHeaderKey("setBGTree", value)}} width="6ch"/>
               <span>Forest 4</span>
               <OptionbarInputSelect value={header.setBGTree4} options={[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 31, 51, 71, 72, 73]} onChange={(value) => {setHeaderKey("setBGTree", value)}} width="6ch"/>
            </>
         }
         <span>Corruption</span>
         <OptionbarInputSelect value={header.setBGCorruption} options={version >= 225 ? [0, 1, 2, 3, 4] : [0, 1]} onChange={(value) => {setHeaderKey("setBGCorruption", value)}} width="6ch"/>
         <span>Jungle</span>
         <OptionbarInputSelect value={header.setBGJungle} options={version >= 225 ? [0, 1, 2, 3, 4, 5] : [0, 1]} onChange={(value) => {setHeaderKey("setBGJungle", value)}} width="6ch"/>
         <span>Deep jungle</span>
         <OptionbarInputSelect value={header.jungleBackStyle} options={[0, 1]} onChange={(value) => {setHeaderKey("jungleBackStyle", value)}} width="6ch"/>
         <span>Snow</span>
         <OptionbarInputSelect value={header.setBGSnow} options={version >= 225 ? [0, 1, 2, 3, 4, 5, 6, 7, 21, 22, 31, 32, 41, 42] : [0, 1, 2, 3, 4, 21, 22, 31, 32, 41, 42]} onChange={(value) => {setHeaderKey("setBGSnow", value)}} width="6ch"/>
         <span>Deep snow</span>
         <OptionbarInputSelect value={header.iceBackStyle} options={[0, 1, 2, 3]} onChange={(value) => {setHeaderKey("iceBackStyle", value)}} width="6ch"/>
         <span>Hallow</span>
         <OptionbarInputSelect value={header.setBGHallow} options={version >= 225 ? [0, 1, 2, 3, 4] : [0, 1]} onChange={(value) => {setHeaderKey("setBGHallow", value)}} width="6ch"/>
         <span>Crimson</span>
         <OptionbarInputSelect value={header.setBGCrimson} options={version >= 225 ? [0, 1, 2, 3, 4, 5] : [0, 1, 2]} onChange={(value) => {setHeaderKey("setBGCrimson", value)}} width="6ch"/>
         <span>Desert</span>
         <OptionbarInputSelect value={header.setBGDesert} options={version >= 225 ? [0, 1, 2, 3, 4] : [0, 1]} onChange={(value) => {setHeaderKey("setBGDesert", value)}} width="6ch"/>
         <span>Ocean</span>
         <OptionbarInputSelect value={header.setBGOcean} options={version >= 225 ? [0, 1, 2, 3, 4, 5] : [0, 1, 2]} onChange={(value) => {setHeaderKey("setBGOcean", value)}} width="6ch"/>
         {
            version >= 225 &&
            <>
               <span>Mushroom</span>
               <OptionbarInputSelect value={header.setBGMushroom} options={[0, 1, 2, 3]} onChange={(value) => {setHeaderKey("setBGMushroom", value)}} width="6ch"/>
            </>
         }
         <span>Underground X 1</span>
         <div className="sidebar-view-general-row-spanner">
            <OptionbarInputSlider value={header.caveBackX[0]} onChange={(value) => {setHeaderKey("caveBackX", value, 0)}} min={0} max={header.maxTilesX} input inputWidth="6ch"/>
            {
               !mobile &&
               <OptionbarInputLocation icon locationName="Underground background X 1" onLocation={(x,y) => {setHeaderKey("caveBackX", x, 0)}}/>
            }
         </div>
         <span>Underground X 2</span>
         <div className="sidebar-view-general-row-spanner">
            <OptionbarInputSlider value={header.caveBackX[1]} onChange={(value) => {setHeaderKey("caveBackX", value, 1)}} min={0} max={header.maxTilesX} input inputWidth="6ch"/>
            {
               !mobile &&
               <OptionbarInputLocation icon locationName="Underground background X 1" onLocation={(x,y) => {setHeaderKey("caveBackX", x, 1)}}/>
            }
         </div>
         <span>Underground X 3</span>
         <div className="sidebar-view-general-row-spanner">
            <OptionbarInputSlider value={header.caveBackX[2]} onChange={(value) => {setHeaderKey("caveBackX", value, 2)}} min={0} max={header.maxTilesX} input inputWidth="6ch"/>
            {
               !mobile &&
               <OptionbarInputLocation icon locationName="Underground background X 1" onLocation={(x,y) => {setHeaderKey("caveBackX", x, 2)}}/>
            }
         </div>
         <span>Underground</span>
         <div className="sidebar-view-general-row-spanner">
            <OptionbarInputSelect value={header.caveBackStyle[0]} className="sidebar-view-general-input-select" options={[0, 1, 2, 3, 4, 5, 6, 7]} onChange={(value) => {setHeaderKey("caveBackStyle", value, 0)}}/>
            <OptionbarInputSelect value={header.caveBackStyle[1]} className="sidebar-view-general-input-select" options={[0, 1, 2, 3, 4, 5, 6, 7]} onChange={(value) => {setHeaderKey("caveBackStyle", value, 1)}}/>
            <OptionbarInputSelect value={header.caveBackStyle[2]} className="sidebar-view-general-input-select" options={[0, 1, 2, 3, 4, 5, 6, 7]} onChange={(value) => {setHeaderKey("caveBackStyle", value, 2)}}/>
            <OptionbarInputSelect value={header.caveBackStyle[3]} className="sidebar-view-general-input-select" options={[0, 1, 2, 3, 4, 5, 6, 7]} onChange={(value) => {setHeaderKey("caveBackStyle", value, 3)}}/>
         </div>
         {
            version >= 225 &&
            <>
               <span>Underworld</span>
               <OptionbarInputSelect value={header.setBGUnderworld} options={[0, 1, 2]} onChange={(value) => {setHeaderKey("setBGUnderworld", value)}} width="6ch"/>
            </>
         }
         <span>Underworld walls</span>
         <OptionbarInputSelect value={header.hellBackStyle} options={[0, 1, 2]} onChange={(value) => {setHeaderKey("hellBackStyle", value)}} width="6ch"/>

         {
            version >= 225 &&
            <>
               <div className="sidebar-view-general-row-divider"><span>Pets bought</span></div>

               <span>Cat</span>
               <OptionbarInputCheckbox value={header.boughtCat} onChange={(value) => {setHeaderKey("boughtCat", value)}} />
               <span>Dog</span>
               <OptionbarInputCheckbox value={header.boughtDog} onChange={(value) => {setHeaderKey("boughtDog", value)}} />
               <span>Bunny</span>
               <OptionbarInputCheckbox value={header.boughtBunny} onChange={(value) => {setHeaderKey("boughtBunny", value)}} />
            </>
         }

         {
            version >= 250 &&
            <>
               <div className="sidebar-view-general-row-divider"><span>NPC Unlocks</span></div>
               
               <span>Slime Blue spawn</span>
               <OptionbarInputCheckbox value={header.unlockedSlimeBlueSpawn} onChange={(value) => {setHeaderKey("unlockedSlimeBlueSpawn", value)}} />
            </>
         }
         {
            version >= 251 &&
            <>
               <span>Slime Green spawn</span>
               <OptionbarInputCheckbox value={header.unlockedSlimeGreenSpawn} onChange={(value) => {setHeaderKey("unlockedSlimeGreenSpawn", value)}} />
               <span>Slime Old spawn</span>
               <OptionbarInputCheckbox value={header.unlockedSlimeOldSpawn} onChange={(value) => {setHeaderKey("unlockedSlimeOldSpawn", value)}} />
               <span>Slime Purple spawn</span>
               <OptionbarInputCheckbox value={header.unlockedSlimePurpleSpawn} onChange={(value) => {setHeaderKey("unlockedSlimePurpleSpawn", value)}} />
               <span>Slime Rainbow spawn</span>
               <OptionbarInputCheckbox value={header.unlockedSlimeRainbowSpawn} onChange={(value) => {setHeaderKey("unlockedSlimeRainbowSpawn", value)}} />
               <span>Slime Red spawn</span>
               <OptionbarInputCheckbox value={header.unlockedSlimeRedSpawn} onChange={(value) => {setHeaderKey("unlockedSlimeRedSpawn", value)}} />
               <span>Slime Yellow spawn</span>
               <OptionbarInputCheckbox value={header.unlockedSlimeYellowSpawn} onChange={(value) => {setHeaderKey("unlockedSlimeYellowSpawn", value)}} />
               <span>Slime Copper spawn</span>
               <OptionbarInputCheckbox value={header.unlockedSlimeCopperSpawn} onChange={(value) => {setHeaderKey("unlockedSlimeCopperSpawn", value)}} />
               <span>Merchant spawn</span>
               <OptionbarInputCheckbox value={header.unlockedMerchantSpawn} onChange={(value) => {setHeaderKey("unlockedMerchantSpawn", value)}} />
               <span>Demolition spawn</span>
               <OptionbarInputCheckbox value={header.unlockedDemolitionistSpawn} onChange={(value) => {setHeaderKey("unlockedDemolitionistSpawn", value)}} />
               <span>Party Girl spawn</span>
               <OptionbarInputCheckbox value={header.unlockedPartyGirlSpawn} onChange={(value) => {setHeaderKey("unlockedPartyGirlSpawn", value)}} />
               <span>Dye Trader spawn</span>
               <OptionbarInputCheckbox value={header.unlockedDyeTraderSpawn} onChange={(value) => {setHeaderKey("unlockedDyeTraderSpawn", value)}} />
               <span>Truffle spawn</span>
               <OptionbarInputCheckbox value={header.unlockedTruffleSpawn} onChange={(value) => {setHeaderKey("unlockedTruffleSpawn", value)}} />
               <span>Arms Dealer spawn</span>
               <OptionbarInputCheckbox value={header.unlockedArmsDealerSpawn} onChange={(value) => {setHeaderKey("unlockedArmsDealerSpawn", value)}} />
               <span>Nurse spawn</span>
               <OptionbarInputCheckbox value={header.unlockedNurseSpawn} onChange={(value) => {setHeaderKey("unlockedNurseSpawn", value)}} />
            </>
         }
         {
            version >= 261 &&
            <>
               <span>Princess spawn</span>
               <OptionbarInputCheckbox value={header.unlockedPrincessSpawn} onChange={(value) => {setHeaderKey("unlockedPrincessSpawn", value)}} />
            </>
         }

         <div className="sidebar-view-general-row-divider"><span>NPCs saved</span></div>

         <span>Goblin</span>
         <OptionbarInputCheckbox value={header.savedGoblin} onChange={(value) => {setHeaderKey("savedGoblin", value)}} />
         <span>Wizard</span>
         <OptionbarInputCheckbox value={header.savedWizard} onChange={(value) => {setHeaderKey("savedWizard", value)}} />
         <span>Mechanic</span>
         <OptionbarInputCheckbox value={header.savedMech} onChange={(value) => {setHeaderKey("savedMech", value)}} />
         <span>Angler</span>
         <OptionbarInputCheckbox value={header.savedAngler} onChange={(value) => {setHeaderKey("savedAngler", value)}} />
         <span>Stylist</span>
         <OptionbarInputCheckbox value={header.savedStylist} onChange={(value) => {setHeaderKey("savedStylist", value)}} />
         <span>Tax Collector</span>
         <OptionbarInputCheckbox value={header.savedTaxCollector} onChange={(value) => {setHeaderKey("savedTaxCollector", value)}} />
         {
            version >= 225 &&
            <>
               <span>Golfer</span>
               <OptionbarInputCheckbox value={header.savedGolfer} onChange={(value) => {setHeaderKey("savedGolfer", value)}} />
            </>
         }
         <span>Tavern Keep</span>
         <OptionbarInputCheckbox value={header.savedBartender} onChange={(value) => {setHeaderKey("savedBartender", value)}} />

         <div className="sidebar-view-general-row-divider"><span>Bosses downed</span></div>

         <span>King Slime</span>
         <OptionbarInputCheckbox value={header.downedSlimeKing} onChange={(value) => {setHeaderKey("downedSlimeKing", value)}} />
         <span>Eye of Cthulu</span>
         <OptionbarInputCheckbox value={header.downedBoss1} onChange={(value) => {setHeaderKey("downedBoss1", value)}} />
         <span>Eater of Worlds</span>
         <OptionbarInputCheckbox value={header.downedBoss2} onChange={(value) => {setHeaderKey("downedBoss2", value)}} />
         <span>Skeletron</span>
         <OptionbarInputCheckbox value={header.downedBoss3} onChange={(value) => {setHeaderKey("downedBoss3", value)}} />
         <span>Queen Bee</span>
         <OptionbarInputCheckbox value={header.downedQueenBee} onChange={(value) => {setHeaderKey("downedQueenBee", value)}} />
         {
            version >= 225 &&
            <>
               <span>Queen Slime</span>
               <OptionbarInputCheckbox value={header.downedQueenSlime} onChange={(value) => {setHeaderKey("downedQueenSlime", value)}} />
            </>
         }
         {
            version >= 240 &&
            <>
               <span>Deerclops</span>
               <OptionbarInputCheckbox value={header.downedDeerclops} onChange={(value) => {setHeaderKey("downedDeerclops", value)}} />
            </>
         }
         <span>Any mechanical boss</span>
         <OptionbarInputCheckbox value={header.downedMechBossAny} onChange={(value) => {setHeaderKey("downedMechBossAny", value)}} />
         <span>The Destroyer</span>
         <OptionbarInputCheckbox value={header.downedMechBoss1} onChange={(value) => {setHeaderKey("downedMechBoss1", value)}} />
         <span>Skeletron Prime</span>
         <OptionbarInputCheckbox value={header.downedMechBoss2} onChange={(value) => {setHeaderKey("downedMechBoss2", value)}} />
         <span>The Twins</span>
         <OptionbarInputCheckbox value={header.downedMechBoss3} onChange={(value) => {setHeaderKey("downedMechBoss3", value)}} />
         <span>Plantera</span>
         <OptionbarInputCheckbox value={header.downedPlantBoss} onChange={(value) => {setHeaderKey("downedPlantBoss", value)}} />
         {
            version >= 225 &&
            <>
               <span>Empress of Light</span>
               <OptionbarInputCheckbox value={header.downedEmpressOfLight} onChange={(value) => {setHeaderKey("downedEmpressOfLight", value)}} />
            </>
         }
         <span>Golem</span>
         <OptionbarInputCheckbox value={header.downedGolemBoss} onChange={(value) => {setHeaderKey("downedGolemBoss", value)}} />
         <span>Fishron</span>
         <OptionbarInputCheckbox value={header.downedFishron} onChange={(value) => {setHeaderKey("downedFishron", value)}} />
         <span>Lunatic Cultists</span>
         <OptionbarInputCheckbox value={header.downedAncientCultist} onChange={(value) => {setHeaderKey("downedAncientCultist", value)}} />
         <span>Moon Lord</span>
         <OptionbarInputCheckbox value={header.downedMoonlord} onChange={(value) => {setHeaderKey("downedMoonlord", value)}} />

         <div className="sidebar-view-general-row-divider"><span>Invasion bosses downed</span></div>

         <span>Clown</span>
         <OptionbarInputCheckbox value={header.downedClown} onChange={(value) => {setHeaderKey("downedClown", value)}} />
         <span>Mourning Wood</span>
         <OptionbarInputCheckbox value={header.downedHalloweenTree} onChange={(value) => {setHeaderKey("downedHalloweenTree", value)}} />
         <span>Pumpking</span>
         <OptionbarInputCheckbox value={header.downedHalloweenKing} onChange={(value) => {setHeaderKey("downedHalloweenKing", value)}} />
         <span>Ice Queen</span>
         <OptionbarInputCheckbox value={header.downedChristmasIceQueen} onChange={(value) => {setHeaderKey("downedChristmasIceQueen", value)}} />
         <span>Santa-NK1</span>
         <OptionbarInputCheckbox value={header.downedChristmasSantank} onChange={(value) => {setHeaderKey("downedChristmasSantank", value)}} />
         <span>EverScream</span>
         <OptionbarInputCheckbox value={header.downedChristmasTree} onChange={(value) => {setHeaderKey("downedChristmasTree", value)}} />
         <span>Solar Pillar</span>
         <OptionbarInputCheckbox value={header.downedTowerSolar} onChange={(value) => {setHeaderKey("downedTowerSolar", value)}} />
         <span>Vortex Pillar</span>
         <OptionbarInputCheckbox value={header.downedTowerVortex} onChange={(value) => {setHeaderKey("downedTowerVortex", value)}} />
         <span>Nebula Pillar</span>
         <OptionbarInputCheckbox value={header.downedTowerNebula} onChange={(value) => {setHeaderKey("downedTowerNebula", value)}} />
         <span>Stardust Pillar</span>
         <OptionbarInputCheckbox value={header.downedTowerStardust} onChange={(value) => {setHeaderKey("downedTowerStardust", value)}} />
         {
            version >= 140 &&
            <>
               <span>Solar Pillar active</span>
               <OptionbarInputCheckbox value={header.TowerActiveSolar} onChange={(value) => {setHeaderKey("TowerActiveSolar", value)}} />
               <span>Vortex Pillar active</span>
               <OptionbarInputCheckbox value={header.TowerActiveVortex} onChange={(value) => {setHeaderKey("TowerActiveVortex", value)}} />
               <span>Nebula Pillar active</span>
               <OptionbarInputCheckbox value={header.TowerActiveNebula} onChange={(value) => {setHeaderKey("TowerActiveNebula", value)}} />
               <span>Stardust Pillar active</span>
               <OptionbarInputCheckbox value={header.TowerActiveStardust} onChange={(value) => {setHeaderKey("TowerActiveStardust", value)}} />
               <span>Lunar apocalypse</span>
               <OptionbarInputCheckbox value={header.LunarApocalypseIsUp} onChange={(value) => {setHeaderKey("LunarApocalypseIsUp", value)}} />
            </>
         }
         <div className="sidebar-view-general-row-divider"><span>Invasions downed</span></div>

         <span>Goblin army</span>
         <OptionbarInputCheckbox value={header.downedGoblins} onChange={(value) => {setHeaderKey("downedGoblins", value)}} />
         <span>Pirate Invasion</span>
         <OptionbarInputCheckbox value={header.downedPirates} onChange={(value) => {setHeaderKey("downedPirates", value)}} />
         <span>Frost Legion</span>
         <OptionbarInputCheckbox value={header.downedFrost} onChange={(value) => {setHeaderKey("downedFrost", value)}} />
         <span>Martian Madness</span>
         <OptionbarInputCheckbox value={header.downedMartians} onChange={(value) => {setHeaderKey("downedMartians", value)}} />
      </div>
   );
}

export default connect(
   state => {
      return {
         fileFormatHeader: state.canvas.worldObject.fileFormatHeader,
         header: { ...state.canvas.worldObject.header },
         unsafeOnlyTiles: state.canvas.unsafeOnlyTiles,
         creativePowers: { ...state.canvas.worldObject.creativePowers },
         mobile: state.mobile
      };
   },
   { stateChange }
)(SidebarCategoryGeneral);
