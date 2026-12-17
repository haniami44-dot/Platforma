using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Platforma.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddDemoWorkspace : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "DemoWorkspaceId",
                table: "users",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "IsDemo",
                table: "employers",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.CreateIndex(
                name: "IX_users_DemoWorkspaceId",
                table: "users",
                column: "DemoWorkspaceId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_users_DemoWorkspaceId",
                table: "users");

            migrationBuilder.DropColumn(
                name: "DemoWorkspaceId",
                table: "users");

            migrationBuilder.DropColumn(
                name: "IsDemo",
                table: "employers");
        }
    }
}
